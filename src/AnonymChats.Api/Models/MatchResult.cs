using AnonymChats.Shared.Models;

namespace AnonymChats.Api.Models;

internal sealed record MatchResult(
    Guid RoomId,
    string FirstConnectionId,
    string SecondConnectionId,
    IReadOnlyList<PeerInfo> Peers);

internal sealed record LeaveRoomResult(
    Guid RoomId,
    string? RemainingConnectionId,
    bool ShouldNotifyRemaining);