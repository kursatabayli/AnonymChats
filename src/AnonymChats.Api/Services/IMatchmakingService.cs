using System.Diagnostics.CodeAnalysis;
using AnonymChats.Api.Models;

namespace AnonymChats.Api.Services;

internal interface IMatchmakingService
{
    int OnlineUserCount { get; }

    void RegisterSession(string connectionId, string countryCode);

    MatchResult? JoinQueue(string connectionId, ReadOnlyMemory<byte> publicKey);

    bool TryMarkRoomAnnounced(Guid roomId);

    bool TryGetRoutingInfo(
        string connectionId,
        out Guid senderPeerId,
        [NotNullWhen(true)] out string? partnerConnectionId);

    LeaveRoomResult? LeaveQueueOrRoom(string connectionId);

    LeaveRoomResult? Disconnect(string connectionId);
}