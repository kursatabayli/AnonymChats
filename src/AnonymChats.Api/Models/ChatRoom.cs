namespace AnonymChats.Api.Models;

internal sealed class ChatRoom(string firstConnectionId, string secondConnectionId)
{
    public Guid RoomId { get; } = Guid.CreateVersion7();
    private string FirstConnectionId { get; } = firstConnectionId;
    private string SecondConnectionId { get; } = secondConnectionId;
    public bool IsAnnouncementSent { get; set; }

    public string? GetPartnerConnectionId(string connectionId)
    {
        if (string.Equals(connectionId, FirstConnectionId, StringComparison.Ordinal))
        {
            return SecondConnectionId;
        }

        if (string.Equals(connectionId, SecondConnectionId, StringComparison.Ordinal))
        {
            return FirstConnectionId;
        }

        return null;
    }
}