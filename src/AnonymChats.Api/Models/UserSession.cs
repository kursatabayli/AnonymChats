namespace AnonymChats.Api.Models;

internal enum UserStatus
{
    Idle,
    Waiting,
    Chatting
}

internal sealed class UserSession
{
    public Guid PeerId { get; } = Guid.CreateVersion7();
    public required string ConnectionId { get; init; }
    public required string CountryCode { get; init; }
    public UserStatus Status { get; set; } = UserStatus.Idle;
    public ReadOnlyMemory<byte> PublicKey { get; set; }
    public Guid? CurrentRoomId { get; set; }
}