
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("Blockcgain music ecosystem", function () {

  async function deploySystem() {
    const [
      ,
      publisher,
      composer,
      vocalist,
      buyer,
      stranger
    ] = await ethers.getSigners();

    const registry = await ethers.deployContract("MusicRegistry");
    await registry.waitForDeployment();

    const market = await ethers.deployContract(
      "MusicMarketplace",
      [await registry.getAddress()]
    );
    await market.waitForDeployment();

    // Register all potential contributors.
    await registry.connect(publisher).registerArtist("Producer");
    await registry.connect(composer).registerArtist("Composer");
    await registry.connect(vocalist).registerArtist("Vocalist");
    await registry.connect(stranger).registerArtist("Stranger");

    const fileHash = ethers.keccak256(
      ethers.toUtf8Bytes("master")
    );

    const agreementHash = ethers.keccak256(
      ethers.toUtf8Bytes("rights-agreement-v1")
    );

    const price = 101n;

    return {
      publisher,
      composer,
      vocalist,
      buyer,
      stranger,
      registry,
      market,
      fileHash,
      agreementHash,
      price
    };
  }

  // Commit the original file hash before publishing.
  // This mirrors the frontend commitment:
  // keccak256(abi.encodePacked(address, fileHash))
  async function commitFile(
    registry: any,
    publisher: any,
    fileHash: string
  ) {
    const commitment = ethers.solidityPackedKeccak256(
      ["address", "bytes32"],
      [publisher.address, fileHash]
    );

    await registry.connect(publisher).commitToFile(commitment);
  }

  async function createProposal(
    registry: any,
    publisher: any,
    composer: any,
    vocalist: any,
    fileHash: string,
    price: bigint,
    agreementHash: string
  ) {
    await commitFile(registry, publisher, fileHash);

    return registry.connect(publisher).publishTrackWithShares(
      "Collaborative Track",
      "bafy-meta",
      "bafy-audio",
      fileHash,
      price,
      [
        publisher.address,
        composer.address,
        vocalist.address
      ],
      [
        5000,
        3000,
        2000
      ],
      agreementHash
    );
  }

  // --------------------------------------------------
  // 1. SINGLE-ARTIST WORKFLOW
  // --------------------------------------------------

  describe("Single-artist publishing", function () {

    it("lets an artist publish and a buyer purchase once", async function () {
      const {
        publisher,
        buyer,
        registry,
        market,
        fileHash
      } = await deploySystem();

      const price = ethers.parseEther("0.01");

      await commitFile(registry, publisher, fileHash);

      await registry.connect(publisher).publishTrack(
        "First light",
        "bafy-meta",
        "bafy-audio",
        fileHash,
        price
      );

      await market.connect(buyer).purchaseTrack(
        1n,
        { value: price }
      );

      expect(
        await market.hasPurchased(1n, buyer.address)
      ).to.equal(true);

      expect(
        await market.pendingEarnings(publisher.address)
      ).to.equal(price);

      await expect(
        market.connect(buyer).purchaseTrack(
          1n,
          { value: price }
        )
      ).to.be.revertedWith("Already purchased");
    });

  });

  // --------------------------------------------------
  // 2. CONTRIBUTOR PROPOSAL VALIDATION
  // --------------------------------------------------

  describe("Contributor proposal validation", function () {

    it("creates a valid proposal with three contributors", async function () {
      const {
        publisher,
        composer,
        vocalist,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      expect(
        await registry.isContributor(1n, publisher.address)
      ).to.equal(true);

      expect(
        await registry.isContributor(1n, composer.address)
      ).to.equal(true);

      expect(
        await registry.isContributor(1n, vocalist.address)
      ).to.equal(true);

      // Revenue shares are only readable after finalization.
	await expect(
  registry.getRevenueShares(1n)
).to.be.revert(ethers);     

    });

    it("rejects duplicate contributor wallets", async function () {
      const {
        publisher,
        composer,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await commitFile(registry, publisher, fileHash);

      await expect(
        registry.connect(publisher).publishTrackWithShares(
          "Duplicate Track",
          "bafy-meta",
          "bafy-audio",
          fileHash,
          price,
          [
            publisher.address,
            composer.address,
            composer.address
          ],
          [5000, 2500, 2500],
          agreementHash
        )
      ).to.be.revertedWith("Duplicate contributor");
    });

    it("rejects shares that do not total 100 percent", async function () {
      const {
        publisher,
        composer,
        vocalist,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await commitFile(registry, publisher, fileHash);

      await expect(
        registry.connect(publisher).publishTrackWithShares(
          "Invalid Shares",
          "bafy-meta",
          "bafy-audio",
          fileHash,
          price,
          [
            publisher.address,
            composer.address,
            vocalist.address
          ],
          [5000, 3000, 1000],
          agreementHash
        )
      ).to.be.revertedWith("Shares must equal 100%");
    });

    it("requires the publisher to be a contributor", async function () {
      const {
        publisher,
        composer,
        vocalist,
        stranger,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await commitFile(registry, publisher, fileHash);

      await expect(
        registry.connect(publisher).publishTrackWithShares(
          "Missing Publisher",
          "bafy-meta",
          "bafy-audio",
          fileHash,
          price,
          [
            composer.address,
            vocalist.address,
            stranger.address
          ],
          [5000, 3000, 2000],
          agreementHash
        )
      ).to.be.revertedWith("Publisher must be included");
    });

  });

  // --------------------------------------------------
  // 3. CONTRIBUTOR APPROVAL AND FINALIZATION
  // --------------------------------------------------

  describe("Contributor approval", function () {

    it("prevents purchases until all contributors accept", async function () {
      const {
        publisher,
        composer,
        vocalist,
        buyer,
        registry,
        market,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await expect(
        market.connect(buyer).purchaseTrack(
          1n,
          { value: price }
        )
      ).to.be.revertedWith("Track is unavailable");

      await registry.connect(composer).respondToProposal(1n, true);

      await registry.connect(vocalist).respondToProposal(1n, true);

      await registry.connect(publisher).finalizeTrack(1n);

      const saleInfo = await registry.getSaleInfo(1n);

      expect(saleInfo[2]).to.equal(true);

      await market.connect(buyer).purchaseTrack(
        1n,
        { value: price }
      );

      expect(
        await market.hasPurchased(1n, buyer.address)
      ).to.equal(true);
    });

    it("rejects responses from uninvited wallets", async function () {
      const {
        publisher,
        composer,
        vocalist,
        stranger,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await expect(
        registry.connect(stranger).respondToProposal(1n, true)
      ).to.be.revertedWith("Not a contributor");
    });

    it("does not finalize when a contributor rejects", async function () {
      const {
        publisher,
        composer,
        vocalist,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await registry.connect(composer).respondToProposal(1n, true);

      await registry.connect(vocalist).respondToProposal(1n, false);

      await expect(
        registry.connect(publisher).finalizeTrack(1n)
      ).to.be.revertedWith("Contributor rejected");

      await registry.connect(publisher).cancelProposal(1n);

      expect(
        await registry.proposalStatus(1n)
      ).to.equal(3n);
    });

    it("does not allow finalization before everyone responds", async function () {
      const {
        publisher,
        composer,
        vocalist,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await registry.connect(composer).respondToProposal(1n, true);

      await expect(
        registry.connect(publisher).finalizeTrack(1n)
      ).to.be.revertedWith("Contributor has not responded");
    });

    it("does not allow a contributor to respond twice", async function () {
      const {
        publisher,
        composer,
        vocalist,
        registry,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await registry.connect(composer).respondToProposal(1n, true);

      await expect(
        registry.connect(composer).respondToProposal(1n, true)
      ).to.be.revertedWith("Already responded");
    });

  });

  // --------------------------------------------------
  // 4. REVENUE DISTRIBUTION
  // --------------------------------------------------

  describe("Multi-contributor marketplace payments", function () {

    it("distributes the complete purchase payment according to approved shares", async function () {
      const {
        publisher,
        composer,
        vocalist,
        buyer,
        registry,
        market,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await registry.connect(composer).respondToProposal(1n, true);

      await registry.connect(vocalist).respondToProposal(1n, true);

      await registry.connect(publisher).finalizeTrack(1n);

      await market.connect(buyer).purchaseTrack(
        1n,
        { value: price }
      );

      // Price = 101 wei
      // Publisher = 50%
      // Composer = 30%
      // Vocalist = 20%
      //
      // Publisher: 50 wei
      // Composer: 30 wei
      // Vocalist: remaining 21 wei

      expect(
        await market.pendingEarnings(publisher.address)
      ).to.equal(50n);

      expect(
        await market.pendingEarnings(composer.address)
      ).to.equal(30n);

      expect(
        await market.pendingEarnings(vocalist.address)
      ).to.equal(21n);

      const totalDistributed =
        await market.pendingEarnings(publisher.address) +
        await market.pendingEarnings(composer.address) +
        await market.pendingEarnings(vocalist.address);

      expect(totalDistributed).to.equal(price);
    });

    it("allows each contributor to withdraw their own earnings", async function () {
      const {
        publisher,
        composer,
        vocalist,
        buyer,
        registry,
        market,
        fileHash,
        agreementHash,
        price
      } = await deploySystem();

      await createProposal(
        registry,
        publisher,
        composer,
        vocalist,
        fileHash,
        price,
        agreementHash
      );

      await registry.connect(composer).respondToProposal(1n, true);

      await registry.connect(vocalist).respondToProposal(1n, true);

      await registry.connect(publisher).finalizeTrack(1n);

      await market.connect(buyer).purchaseTrack(
        1n,
        { value: price }
      );

      await market.connect(publisher).withdrawEarnings();
      await market.connect(composer).withdrawEarnings();
      await market.connect(vocalist).withdrawEarnings();

      expect(
        await market.pendingEarnings(publisher.address)
      ).to.equal(0n);

      expect(
        await market.pendingEarnings(composer.address)
      ).to.equal(0n);

      expect(
        await market.pendingEarnings(vocalist.address)
      ).to.equal(0n);
    });

  });

});

