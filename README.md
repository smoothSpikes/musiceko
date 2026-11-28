# Murmur

A Scaffold-ETH 2 app for publishing and buying tracks. Audio stays off-chain (encrypted). `MusicRegistry` stores the pointers and price. `MusicMarketplace` takes payment and pays the artist in full.

## Run it

From this folder, in three terminals:

```bash
yarn chain
yarn deploy
yarn start
```

Open http://localhost:3000.

`yarn chain` is the local blockchain. `yarn deploy` publishes the two contracts and refreshes `packages/nextjs/contracts/deployedContracts.ts`. `yarn start` is the site: Discover, Library, Studio, and Publish.

Without `PINATA_JWT`, uploads stay in `packages/nextjs/.data` and are served from `/api/ipfs`. Copy `packages/nextjs/.env.example` to `.env.local` when you want a real key secret or Pinata.

Contract tests: `yarn test`.
