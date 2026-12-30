using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using AnonymChats.Api.Models;
using AnonymChats.Shared.Models;

namespace AnonymChats.Api.Services;

internal sealed class MatchmakingService : IMatchmakingService
{
    private const int MinKeyPackageBytes = 64;
    private const int MaxKeyPackageBytes = 4096;

    private readonly ConcurrentDictionary<string, UserSession> _sessions = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<Guid, ChatRoom> _rooms = new();
    private readonly Queue<string> _waitingQueue = new();
    private readonly Lock _matchLock = new();

    public int OnlineUserCount => _sessions.Count;

    public void RegisterSession(string connectionId, string countryCode)
    {
        _sessions[connectionId] = new UserSession
        {
            ConnectionId = connectionId,
            CountryCode = countryCode
        };
    }

    public MatchResult? JoinQueue(string connectionId, ReadOnlyMemory<byte> publicKey)
    {
        if (publicKey.Length is < MinKeyPackageBytes or > MaxKeyPackageBytes)
        {
            throw new ArgumentException(
                $"KeyPackage length must be between {MinKeyPackageBytes} and {MaxKeyPackageBytes} bytes.",
                nameof(publicKey));
        }

        lock (_matchLock)
        {
            if (!_sessions.TryGetValue(connectionId, out var session) || session.Status != UserStatus.Idle)
            {
                return null;
            }

            session.PublicKey = publicKey;
            session.Status = UserStatus.Waiting;
            _waitingQueue.Enqueue(connectionId);

            return TryFormPairLocked();
        }
    }

    public bool TryMarkRoomAnnounced(Guid roomId)
    {
        lock (_matchLock)
        {
            if (!_rooms.TryGetValue(roomId, out var room))
            {
                return false;
            }

            room.IsAnnouncementSent = true;
            return true;
        }
    }

    public bool TryGetRoutingInfo(
        string connectionId,
        out Guid senderPeerId,
        [NotNullWhen(true)] out string? partnerConnectionId)
    {
        // Hot path: tamamen kilitsiz okuma
        if (_sessions.TryGetValue(connectionId, out var session) &&
            session is { Status: UserStatus.Chatting, CurrentRoomId: { } roomId } &&
            _rooms.TryGetValue(roomId, out var room) &&
            room.GetPartnerConnectionId(connectionId) is { } partnerId)
        {
            senderPeerId = session.PeerId;
            partnerConnectionId = partnerId;
            return true;
        }

        senderPeerId = Guid.Empty;
        partnerConnectionId = null;
        return false;
    }

    public LeaveRoomResult? LeaveQueueOrRoom(string connectionId)
    {
        lock (_matchLock)
        {
            if (!_sessions.TryGetValue(connectionId, out var session))
            {
                return null;
            }

            return RemoveFromRoomLocked(session);
        }
    }

    public LeaveRoomResult? Disconnect(string connectionId)
    {
        lock (_matchLock)
        {
            if (!_sessions.TryRemove(connectionId, out var session))
            {
                return null;
            }

            session.PublicKey = ReadOnlyMemory<byte>.Empty;
            return RemoveFromRoomLocked(session);
        }
    }

    private MatchResult? TryFormPairLocked()
    {
        UserSession? first = null;
        UserSession? second = null;

        while (_waitingQueue.Count > 0 && second is null)
        {
            var candidateId = _waitingQueue.Dequeue();

            if (!_sessions.TryGetValue(candidateId, out var candidate) ||
                candidate.Status != UserStatus.Waiting ||
                candidate.PublicKey.IsEmpty)
            {
                continue;
            }

            if (first is null)
            {
                first = candidate;
            }
            else if (!string.Equals(first.ConnectionId, candidate.ConnectionId, StringComparison.Ordinal))
            {
                second = candidate;
            }
        }

        if (first is null)
        {
            return null;
        }

        if (second is null)
        {
            _waitingQueue.Enqueue(first.ConnectionId);
            return null;
        }

        var room = new ChatRoom(first.ConnectionId, second.ConnectionId);

        first.Status = UserStatus.Chatting;
        first.CurrentRoomId = room.RoomId;

        second.Status = UserStatus.Chatting;
        second.CurrentRoomId = room.RoomId;

        var peers = new[]
        {
            new PeerInfo(first.PeerId, first.CountryCode, first.PublicKey),
            new PeerInfo(second.PeerId, second.CountryCode, second.PublicKey)
        };

        first.PublicKey = ReadOnlyMemory<byte>.Empty;
        second.PublicKey = ReadOnlyMemory<byte>.Empty;

        _rooms[room.RoomId] = room;

        return new MatchResult(room.RoomId, first.ConnectionId, second.ConnectionId, peers);
    }

    private LeaveRoomResult? RemoveFromRoomLocked(UserSession session)
    {
        var roomId = session.CurrentRoomId;

        session.CurrentRoomId = null;
        session.Status = UserStatus.Idle;
        session.PublicKey = ReadOnlyMemory<byte>.Empty;

        if (roomId is null || !_rooms.TryRemove(roomId.Value, out var room))
        {
            return null;
        }

        var partnerId = room.GetPartnerConnectionId(session.ConnectionId);
        if (partnerId is not null && _sessions.TryGetValue(partnerId, out var partnerSession))
        {
            partnerSession.CurrentRoomId = null;
            partnerSession.Status = UserStatus.Idle;
            partnerSession.PublicKey = ReadOnlyMemory<byte>.Empty;
        }

        return new LeaveRoomResult(room.RoomId, partnerId, room.IsAnnouncementSent);
    }
}