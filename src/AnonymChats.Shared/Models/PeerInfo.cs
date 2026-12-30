namespace AnonymChats.Shared.Models;

public sealed record PeerInfo(
    Guid PeerId,
    string CountryCode,
    ReadOnlyMemory<byte> PublicKey);