using AnonymChats.Api.Models;
using AnonymChats.Api.Services;
using AnonymChats.Shared.Contracts;
using AnonymChats.Shared.Models;
using Microsoft.AspNetCore.SignalR;

namespace AnonymChats.Api.Hubs;

internal sealed class ChatHub(IMatchmakingService matchmaking, ConnectionRateLimiter rateLimiter) : Hub<IChatClient>, IChatServer
{
    private const string CloudflareCountryHeader = "CF-IPCountry";
    private const string UnknownCountry = "XX";

    public override async Task OnConnectedAsync()
    {
        var country = Context.GetHttpContext()?
            .Request.Headers[CloudflareCountryHeader]
            .FirstOrDefault();

        var normalizedCountry = string.IsNullOrWhiteSpace(country)
            ? UnknownCountry
            : country.Trim().ToUpperInvariant();

        matchmaking.RegisterSession(Context.ConnectionId, normalizedCountry);
        await Clients.All.OnOnlineCountUpdated(matchmaking.OnlineUserCount).ConfigureAwait(false);

        await base.OnConnectedAsync().ConfigureAwait(false);
    }

    public async Task JoinQueue(ReadOnlyMemory<byte> publicKey)
    {
        if (!rateLimiter.TryAcquire(Context.ConnectionId, permits: 5))
        {
            throw new HubException("Rate limit exceeded.");
        }
        
        MatchResult? match;
        try
        {
            match = matchmaking.JoinQueue(Context.ConnectionId, publicKey);
        }
        catch (ArgumentException ex)
        {
            throw new HubException(ex.Message, ex);
        }

        if (match is null)
        {
            return;
        }

        if (!matchmaking.TryMarkRoomAnnounced(match.RoomId))
        {
            await Clients.Clients(match.FirstConnectionId, match.SecondConnectionId)
                .OnRoomClosed(RoomCloseReason.PeerDisconnectedBeforeHandshake)
                .ConfigureAwait(false);
            return;
        }

        await Clients.Clients(match.FirstConnectionId, match.SecondConnectionId)
            .OnMatched(match.RoomId, match.Peers)
            .ConfigureAwait(false);
    }

    public Task SendPayload(ReadOnlyMemory<byte> payload)
    {
        if (!rateLimiter.TryAcquire(Context.ConnectionId, permits: 1))
        {
            return Task.CompletedTask;
        }
        
        if (payload.IsEmpty ||
            !matchmaking.TryGetRoutingInfo(Context.ConnectionId, out var senderPeerId, out var partnerConnectionId))
        {
            return Task.CompletedTask;
        }

        return Clients.Client(partnerConnectionId).ReceivePayload(senderPeerId, payload);
    }

    public Task SetTyping(bool isTyping)
    {
        if (!rateLimiter.TryAcquire(Context.ConnectionId, permits: 1))
        {
            return Task.CompletedTask;
        }

        if (!matchmaking.TryGetRoutingInfo(Context.ConnectionId, out _, out var partnerConnectionId))
        {
            return Task.CompletedTask;
        }

        return Clients.Client(partnerConnectionId).OnPeerTyping(isTyping);
    }

    public async Task LeaveRoom()
    {
        var result = matchmaking.LeaveQueueOrRoom(Context.ConnectionId);
        if (result is not null)
        {
            await NotifyPartnerClosedAsync(result).ConfigureAwait(false);
        }
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var result = matchmaking.Disconnect(Context.ConnectionId);
        if (result is not null)
        {
            await NotifyPartnerClosedAsync(result).ConfigureAwait(false);
        }

        await Clients.All.OnOnlineCountUpdated(matchmaking.OnlineUserCount).ConfigureAwait(false);
        await base.OnDisconnectedAsync(exception).ConfigureAwait(false);
    }

    private Task NotifyPartnerClosedAsync(LeaveRoomResult result)
    {
        if (!result.ShouldNotifyRemaining || result.RemainingConnectionId is null)
        {
            return Task.CompletedTask;
        }

        return Clients.Client(result.RemainingConnectionId)
            .OnRoomClosed(RoomCloseReason.PeerLeft);
    }
}