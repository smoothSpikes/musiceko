// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IMusicRegistry {
    function getSaleInfo(uint256 trackId)
        external
        view
        returns (
            address artist,
            uint256 price,
            bool available,
            bool exists
        );

    function getRevenueShares(uint256 trackId)
        external
        view
        returns (
            address[] memory wallets,
            uint16[] memory shares
        );
}
/// @title MusicMarketplace
/// @notice One purchase per wallet per track. Payments accrue to the artist and
///         are pulled with withdrawEarnings(); the marketplace takes no fee.
contract MusicMarketplace {
    IMusicRegistry public immutable musicRegistry;

    mapping(uint256 => mapping(address => bool)) public hasPurchased;
    mapping(address => uint256) public pendingEarnings;

    bool private locked;

    event TrackPurchased(
        uint256 indexed trackId,
        address indexed buyer,
        address indexed artist,
        uint256 amount
    );

    event EarningsWithdrawn(address indexed artist, uint256 amount);
event ContributorEarningsAccrued(
    uint256 indexed trackId,
    address indexed contributor,
    uint256 amount
);

    constructor(address registryAddress) {
        require(registryAddress != address(0), "Invalid registry address");
        require(registryAddress.code.length > 0, "Not a contract");

        musicRegistry = IMusicRegistry(registryAddress);
    }

    modifier nonReentrant() {
        require(!locked, "Reentrant call");
        locked = true;
        _;
        locked = false;
    }


    function purchaseTrack(uint256 trackId) external payable {
    (
        address artist,
        uint256 price,
        bool available,
        bool exists
    ) = musicRegistry.getSaleInfo(trackId);

    require(exists, "Track does not exist");
    require(available, "Track is unavailable");
    require(msg.sender != artist, "Artist cannot buy own track");
    require(!hasPurchased[trackId][msg.sender], "Already purchased");
    require(msg.value == price, "Incorrect payment");

    (
        address[] memory wallets,
        uint16[] memory shares
    ) = musicRegistry.getRevenueShares(trackId);

    require(wallets.length == shares.length, "Invalid revenue shares");

    hasPurchased[trackId][msg.sender] = true;

    uint256 allocated;

    for (uint256 i = 0; i < wallets.length; i++) {
        uint256 amount;

        if (i == wallets.length - 1) {
            // The final contributor receives any rounding remainder.
            amount = msg.value - allocated;
        } else {
            amount = (msg.value * shares[i]) / 10_000;
            allocated += amount;
        }

        pendingEarnings[wallets[i]] += amount;

        emit ContributorEarningsAccrued(
            trackId,
            wallets[i],
            amount
        );
    }

    emit TrackPurchased(
        trackId,
        msg.sender,
        artist,
        msg.value
    );
}

function withdrawEarnings() external nonReentrant {
    uint256 amount = pendingEarnings[msg.sender];

    require(amount > 0, "No earnings to withdraw");

    // Update state before transferring funds.
    pendingEarnings[msg.sender] = 0;

    (bool success, ) = payable(msg.sender).call{value: amount}("");

    require(success, "Withdrawal failed");

    emit EarningsWithdrawn(msg.sender, amount);
}

}
