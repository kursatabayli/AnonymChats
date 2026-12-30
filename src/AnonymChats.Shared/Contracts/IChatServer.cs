namespace AnonymChats.Shared.Contracts;

public interface IChatServer
{
    Task JoinQueue(ReadOnlyMemory<byte> publicKey);
    Task SendPayload(ReadOnlyMemory<byte> payload);
    Task SetTyping(bool isTyping);
    Task LeaveRoom();
}