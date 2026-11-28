import { createPublicClient, http } from "viem";
import type { Abi } from "viem";
import deployedContracts from "~~/contracts/deployedContracts";
import scaffoldConfig from "~~/scaffold.config";

/**
 * Server-side reads used to decide who may receive a decryption key.
 * Uses the first entry of targetNetworks in scaffold.config.ts. Set
 * MURMUR_RPC_URL if the chain's default public RPC is not what you want.
 */
type Deployed = Record<string, { address: `0x${string}`; abi: Abi }>;

const chain = scaffoldConfig.targetNetworks[0];

export const publicClient = createPublicClient({ chain, transport: http(process.env.MURMUR_RPC_URL) });

function contract(name: "MusicRegistry" | "MusicMarketplace") {
  const entry = (deployedContracts as unknown as Record<number, Deployed>)[chain.id]?.[name];
  if (!entry) throw new Error(`${name} is not deployed on ${chain.name}. Run yarn deploy.`);
  return entry;
}

export async function isRegisteredArtist(address: `0x${string}`): Promise<boolean> {
  const c = contract("MusicRegistry");
  return (await publicClient.readContract({
    address: c.address,
    abi: c.abi,
    functionName: "isRegisteredArtist",
    args: [address],
  })) as boolean;
}

export async function getTrackInfo(
  trackId: number,
): Promise<{ artist: string; encryptedAudioCID: string } | null> {
  const c = contract("MusicRegistry");

 const nextTrackId = (await publicClient.readContract({
  address: c.address,
  abi: c.abi,
  functionName: "nextTrackId",
})) as bigint; 
  if (BigInt(trackId) >= nextTrackId) {
    return null;
  }

  const t = (await publicClient.readContract({
    address: c.address,
    abi: c.abi,
    functionName: "getTrack",
    args: [BigInt(trackId)],
  })) as unknown as {
    artist: string;
    encryptedAudioCID: string;
  };

  return {
    artist: t.artist,
    encryptedAudioCID: t.encryptedAudioCID,
  };
}
export async function hasPurchased(trackId: number, address: `0x${string}`): Promise<boolean> {
  const c = contract("MusicMarketplace");
  return (await publicClient.readContract({
    address: c.address,
    abi: c.abi,
    functionName: "hasPurchased",
    args: [BigInt(trackId), address],
  })) as boolean;
}
