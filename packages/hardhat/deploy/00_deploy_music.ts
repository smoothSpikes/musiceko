import { deployScript, artifacts } from "../rocketh/deploy.js";

/**
 * Deploys MusicRegistry, then MusicMarketplace pointed at that registry.
 * The marketplace reads price and availability from the registry and holds
 * artist earnings until withdrawEarnings().
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const registry = await env.deploy("MusicRegistry", {
      account: deployer,
      artifact: artifacts.MusicRegistry,
      args: [],
    });

    await env.deploy("MusicMarketplace", {
      account: deployer,
      artifact: artifacts.MusicMarketplace,
      args: [registry.address],
    });

    console.log("MusicRegistry:", registry.address);
  },
  { tags: ["Music"] },
);
