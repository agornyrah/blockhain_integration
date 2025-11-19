const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("LandRegistry", function () {
  let LandRegistry, landRegistry, owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    LandRegistry = await ethers.getContractFactory("LandRegistry");
    landRegistry = await LandRegistry.deploy();
    await landRegistry.deployed();
  });

  it("Should register a new land", async function () {
    const tx = await landRegistry.registerLand("Test Location", 1000);
    await tx.wait();
    
    const land = await landRegistry.getLand(1);
    
    expect(land[0]).to.equal(owner.address);
    expect(land[1]).to.equal("Test Location");
    expect(land[2].toNumber()).to.equal(1000);
    expect(land[3]).to.equal(true);
  });

  it("Should transfer land ownership", async function () {
    // Register land first
    let tx = await landRegistry.registerLand("Test Location", 1000);
    await tx.wait();
    
    // Transfer ownership
    tx = await landRegistry.transferOwnership(1, addr1.address);
    await tx.wait();
    
    const land = await landRegistry.getLand(1);
    expect(land[0]).to.equal(addr1.address);
  });

  it("Should update land details", async function () {
    // Register land first
    let tx = await landRegistry.registerLand("Test Location", 1000);
    await tx.wait();
    
    // Update details
    tx = await landRegistry.updateLandDetails(1, "New Location", 2000);
    await tx.wait();
    
    const land = await landRegistry.getLand(1);
    expect(land[1]).to.equal("New Location");
    expect(land[2].toNumber()).to.equal(2000);
  });

  it("Should not allow non-owners to transfer land", async function () {
    // Register land first
    let tx = await landRegistry.registerLand("Test Location", 1000);
    await tx.wait();
    
    // Try to transfer from a different account
    try {
      await landRegistry.connect(addr1).transferOwnership(1, addr1.address);
      expect.fail("Expected transaction to revert");
    } catch (error) {
      expect(error.message).to.include("Only the land owner can perform this action");
    }
  });

  it("Should not allow transferring to zero address", async function () {
    // Register land first
    let tx = await landRegistry.registerLand("Test Location", 1000);
    await tx.wait();
    
    try {
      await landRegistry.transferOwnership(1, ethers.constants.AddressZero);
      expect.fail("Expected transaction to revert");
    } catch (error) {
      expect(error.message).to.include("Invalid address");
    }
  });

  it("Should emit events for important actions", async function () {
    // Test LandRegistered event
    const registerTx = await landRegistry.registerLand("Test Location", 1000);
    const registerReceipt = await registerTx.wait();
    const landRegisteredEvent = registerReceipt.events?.find(e => e.event === 'LandRegistered');
    expect(landRegisteredEvent).to.not.be.undefined;
    expect(landRegisteredEvent.args.landId.toNumber()).to.equal(1);
    expect(landRegisteredEvent.args.owner).to.equal(owner.address);
    expect(landRegisteredEvent.args.location).to.equal("Test Location");
    expect(landRegisteredEvent.args.size.toNumber()).to.equal(1000);

    // Test OwnershipTransferred event
    const transferTx = await landRegistry.transferOwnership(1, addr1.address);
    const transferReceipt = await transferTx.wait();
    const ownershipTransferredEvent = transferReceipt.events?.find(e => e.event === 'OwnershipTransferred');
    expect(ownershipTransferredEvent).to.not.be.undefined;
    expect(ownershipTransferredEvent.args.landId.toNumber()).to.equal(1);
    expect(ownershipTransferredEvent.args.previousOwner).to.equal(owner.address);
    expect(ownershipTransferredEvent.args.newOwner).to.equal(addr1.address);

    // Test LandUpdated event
    const updateTx = await landRegistry.connect(addr1).updateLandDetails(1, "New Location", 2000);
    const updateReceipt = await updateTx.wait();
    const landUpdatedEvent = updateReceipt.events?.find(e => e.event === 'LandUpdated');
    expect(landUpdatedEvent).to.not.be.undefined;
    expect(landUpdatedEvent.args.landId.toNumber()).to.equal(1);
    expect(landUpdatedEvent.args.newLocation).to.equal("New Location");
    expect(landUpdatedEvent.args.newSize.toNumber()).to.equal(2000);
  });
});