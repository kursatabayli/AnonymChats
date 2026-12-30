namespace AnonymChats.Shared.Models;

public enum RoomCloseReason
{
    Unknown = 0,
    PeerLeft = 1,
    HandshakeTimeout = 2,
    PeerDisconnectedBeforeHandshake = 3
}