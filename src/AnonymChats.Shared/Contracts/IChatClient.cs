using AnonymChats.Shared.Models;

namespace AnonymChats.Shared.Contracts;

public interface IChatClient
{
    Task OnMatched(Guid roomId, IReadOnlyList<PeerInfo> peers);
    Task ReceivePayload(Guid senderPeerId, ReadOnlyMemory<byte> payload);
    Task OnPeerTyping(bool isTyping);
    Task OnOnlineCountUpdated(int count);
    Task OnRoomClosed(RoomCloseReason reason);
}