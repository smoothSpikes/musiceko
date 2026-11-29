
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MusicRegistry
/// @notice Artists register once, then publish tracks.
/// @notice Audio is stored off-chain in encrypted form, referenced by CID.
/// @notice The registry stores metadata, ownership declarations, pricing,
///         and the original file hash for later integrity verification.
/// @dev An on-chain file hash records a declaration; it does not independently
///      establish legal copyright ownership or real-world artist identity.
contract MusicRegistry {

    struct Contributor {
        address wallet;
        uint16 shareBps;
        bool responded;
        bool accepted;
    }

    enum ProposalStatus {
        None,
        Pending,
        Finalized,
        Cancelled
    }

    struct Track {
        address artist;
        string title;
        string metadataCID;
        string encryptedAudioCID;
        bytes32 originalFileHash;
        uint256 price;
        uint256 publishedAt;
        bool available;
    }

    mapping(address => bool) public isRegisteredArtist;
    mapping(address => string) public artistName;

    mapping(uint256 => Track) private tracks;
    mapping(uint256 => Contributor[]) private contributors;

    mapping(uint256 => mapping(address => bool)) public isContributor;
    mapping(uint256 => ProposalStatus) public proposalStatus;
    mapping(uint256 => bytes32) public agreementHashes;

    mapping(bytes32 => uint256) public commitBlock;
    mapping(bytes32 => uint256) public trackIdByHash;

    uint256 public constant MAX_CONTRIBUTORS = 10;
    uint256 public constant TOTAL_BPS = 10_000;

    uint256 public constant MAX_ARTIST_NAME_BYTES = 64;
    uint256 public constant MAX_TITLE_BYTES = 128;
    uint256 public constant MAX_CID_BYTES = 128;

    uint256 public nextTrackId = 1;

    event ArtistRegistered(
        address indexed artist,
        string name,
        uint256 registeredAt
    );

    event TrackPublished(
        uint256 indexed trackId,
        address indexed artist,
        string title,
        string metadataCID,
        string encryptedAudioCID,
        bytes32 originalFileHash,
        uint256 price
    );

    event TrackAvailabilityChanged(
        uint256 indexed trackId,
        bool available
    );

    event ContributorProposalCreated(
        uint256 indexed trackId,
        address indexed publisher,
        uint256 contributorCount
    );

    event ContributorResponded(
        uint256 indexed trackId,
        address indexed contributor,
        bool accepted
    );

    event TrackAgreementFinalized(
        uint256 indexed trackId,
        bytes32 agreementHash
    );

    event ContributorProposalCancelled(
        uint256 indexed trackId
    );

    modifier onlyRegisteredArtist() {
        require(
            isRegisteredArtist[msg.sender],
            "Artist not registered"
        );
        _;
    }

    // --------------------------------------------------
    // Artist registration
    // --------------------------------------------------

    function registerArtist(string calldata name) external {
        require(
            !isRegisteredArtist[msg.sender],
            "Already registered"
        );

        require(
            bytes(name).length > 0,
            "Name required"
        );

        require(
            bytes(name).length <= MAX_ARTIST_NAME_BYTES,
            "Name too long"
        );

        isRegisteredArtist[msg.sender] = true;
        artistName[msg.sender] = name;

        emit ArtistRegistered(
            msg.sender,
            name,
            block.timestamp
        );
    }

    // --------------------------------------------------
    // Commit-reveal protection
    // --------------------------------------------------

    function commitToFile(
        bytes32 commitment
    ) external onlyRegisteredArtist {
        require(
            commitment != bytes32(0),
            "Invalid commitment"
        );

        require(
            commitBlock[commitment] == 0,
            "Already committed"
        );

        commitBlock[commitment] = block.number;
    }

    // --------------------------------------------------
    // Solo track publishing
    // --------------------------------------------------

    function publishTrack(
        string calldata title,
        string calldata metadataCID,
        string calldata encryptedAudioCID,
        bytes32 originalFileHash,
        uint256 price
    )
        external
        onlyRegisteredArtist
        returns (uint256 trackId)
    {
        trackId = _createTrack(
            title,
            metadataCID,
            encryptedAudioCID,
            originalFileHash,
            price
        );

        contributors[trackId].push(
            Contributor({
                wallet: msg.sender,
                shareBps: uint16(TOTAL_BPS),
                responded: true,
                accepted: true
            })
        );

        isContributor[trackId][msg.sender] = true;

        proposalStatus[trackId] = ProposalStatus.Finalized;
        tracks[trackId].available = true;

        emit TrackAgreementFinalized(
            trackId,
            bytes32(0)
        );

        _emitPublished(trackId);
    }

    // --------------------------------------------------
    // Internal track creation
    // --------------------------------------------------

    function _createTrack(
        string calldata title,
        string calldata metadataCID,
        string calldata encryptedAudioCID,
        bytes32 originalFileHash,
        uint256 price
    ) private returns (uint256 trackId) {

        require(
            bytes(title).length > 0,
            "Title required"
        );

        require(
            bytes(title).length <= MAX_TITLE_BYTES,
            "Title too long"
        );

        require(
            bytes(metadataCID).length > 0,
            "Metadata CID required"
        );

        require(
            bytes(metadataCID).length <= MAX_CID_BYTES,
            "Metadata CID too long"
        );

        require(
            bytes(encryptedAudioCID).length > 0,
            "Audio CID required"
        );

        require(
            bytes(encryptedAudioCID).length <= MAX_CID_BYTES,
            "Audio CID too long"
        );

        require(
            originalFileHash != bytes32(0),
            "File hash required"
        );

        require(
            price > 0,
            "Price must be greater than zero"
        );

        require(
            trackIdByHash[originalFileHash] == 0,
            "File already registered"
        );

        bytes32 commitment = keccak256(
            abi.encodePacked(msg.sender, originalFileHash)
        );

        require(
            commitBlock[commitment] != 0 &&
            block.number > commitBlock[commitment],
            "Commit first"
        );

        delete commitBlock[commitment];

        trackId = nextTrackId++;

        trackIdByHash[originalFileHash] = trackId;

        Track storage t = tracks[trackId];

        t.artist = msg.sender;
        t.title = title;
        t.metadataCID = metadataCID;
        t.encryptedAudioCID = encryptedAudioCID;
        t.originalFileHash = originalFileHash;
        t.price = price;
        t.publishedAt = block.timestamp;
        t.available = false;

        // Publication event is emitted only after finalization.
    }

    // --------------------------------------------------
    // Collaborative track publishing
    // --------------------------------------------------

    function publishTrackWithShares(
        string calldata title,
        string calldata metadataCID,
        string calldata encryptedAudioCID,
        bytes32 originalFileHash,
        uint256 price,
        address[] calldata wallets,
        uint16[] calldata shares,
        bytes32 agreementHash
    )
        external
        onlyRegisteredArtist
        returns (uint256 trackId)
    {
        require(
            wallets.length > 0,
            "No contributors"
        );

        require(
            wallets.length <= MAX_CONTRIBUTORS,
            "Too many contributors"
        );

        require(
            wallets.length == shares.length,
            "Array length mismatch"
        );

        require(
            agreementHash != bytes32(0),
            "Agreement hash required"
        );

        trackId = _createTrack(
            title,
            metadataCID,
            encryptedAudioCID,
            originalFileHash,
            price
        );

        uint256 totalShares;
        bool publisherIncluded;

        for (uint256 i = 0; i < wallets.length; i++) {
            address wallet = wallets[i];

            require(
                wallet != address(0),
                "Invalid contributor"
            );

            require(
                isRegisteredArtist[wallet],
                "Contributor is not a registered artist"
            );

            require(
                shares[i] > 0,
                "Share must be positive"
            );

            require(
                !isContributor[trackId][wallet],
                "Duplicate contributor"
            );

            if (wallet == msg.sender) {
                publisherIncluded = true;
            }

            totalShares += shares[i];

            contributors[trackId].push(
                Contributor({
                    wallet: wallet,
                    shareBps: shares[i],
                    responded: wallet == msg.sender,
                    accepted: wallet == msg.sender
                })
            );

            isContributor[trackId][wallet] = true;
        }

        require(
            publisherIncluded,
            "Publisher must be included"
        );

        require(
            totalShares == TOTAL_BPS,
            "Shares must equal 100%"
        );

        agreementHashes[trackId] = agreementHash;
        proposalStatus[trackId] = ProposalStatus.Pending;

        emit ContributorProposalCreated(
            trackId,
            msg.sender,
            wallets.length
        );
    }

    // --------------------------------------------------
    // Track availability
    // --------------------------------------------------

    /// @notice Lets the artist pause or resume sales.
    /// @notice Existing buyers retain their access.
    function setAvailability(
        uint256 trackId,
        bool available
    ) external {
        Track storage t = tracks[trackId];

        require(
            t.artist != address(0),
            "Track does not exist"
        );

        require(
            t.artist == msg.sender,
            "Not the track artist"
        );

        require(
            proposalStatus[trackId] == ProposalStatus.Finalized,
            "Agreement not finalized"
        );

        t.available = available;

        emit TrackAvailabilityChanged(
            trackId,
            available
        );
    }

    // --------------------------------------------------
    // Track retrieval
    // --------------------------------------------------

    function getTrack(
        uint256 trackId
    ) external view returns (Track memory) {
        require(
            tracks[trackId].artist != address(0),
            "Track does not exist"
        );

        return tracks[trackId];
    }

    /// @notice Returns the information needed by the marketplace.
    function getSaleInfo(
        uint256 trackId
    )
        external
        view
        returns (
            address artist,
            uint256 price,
            bool available,
            bool exists
        )
    {
        Track storage t = tracks[trackId];

        return (
            t.artist,
            t.price,
            t.available,
            t.artist != address(0)
        );
    }

    // --------------------------------------------------
    // Contributor responses
    // --------------------------------------------------

    function respondToProposal(
        uint256 trackId,
        bool accepted
    ) external {
        require(
            proposalStatus[trackId] == ProposalStatus.Pending,
            "Proposal not pending"
        );

        require(
            isContributor[trackId][msg.sender],
            "Not a contributor"
        );

        Contributor[] storage list = contributors[trackId];

        for (uint256 i = 0; i < list.length; i++) {
            if (list[i].wallet == msg.sender) {
                require(
                    !list[i].responded,
                    "Already responded"
                );

                list[i].responded = true;
                list[i].accepted = accepted;

                emit ContributorResponded(
                    trackId,
                    msg.sender,
                    accepted
                );

                return;
            }
        }

        revert("Contributor not found");
    }

    // --------------------------------------------------
    // Agreement finalization
    // --------------------------------------------------

    function finalizeTrack(
        uint256 trackId
    ) external {
        Track storage t = tracks[trackId];

        require(
            t.artist == msg.sender,
            "Not the publisher"
        );

        require(
            proposalStatus[trackId] == ProposalStatus.Pending,
            "Proposal not pending"
        );

        Contributor[] storage list = contributors[trackId];

        for (uint256 i = 0; i < list.length; i++) {
            require(
                list[i].responded,
                "Contributor has not responded"
            );

            require(
                list[i].accepted,
                "Contributor rejected"
            );
        }

        proposalStatus[trackId] = ProposalStatus.Finalized;
        t.available = true;

        emit TrackAgreementFinalized(
            trackId,
            agreementHashes[trackId]
        );

        // Only now is the collaborative track published.
        _emitPublished(trackId);
    }

    // --------------------------------------------------
    // Proposal cancellation
    // --------------------------------------------------

    function cancelProposal(
        uint256 trackId
    ) external {
        Track storage t = tracks[trackId];

        require(
            t.artist == msg.sender,
            "Not the publisher"
        );

        require(
            proposalStatus[trackId] == ProposalStatus.Pending,
            "Proposal not pending"
        );

        proposalStatus[trackId] = ProposalStatus.Cancelled;

        for (
            uint256 i = 0;
            i < contributors[trackId].length;
            i++
        ) {
            address wallet = contributors[trackId][i].wallet;
            isContributor[trackId][wallet] = false;
        }

        t.available = false;

        delete trackIdByHash[t.originalFileHash];

        emit ContributorProposalCancelled(trackId);
    }

    // --------------------------------------------------
    // Revenue distribution
    // --------------------------------------------------

    function getRevenueShares(
        uint256 trackId
    )
        external
        view
        returns (
            address[] memory wallets,
            uint16[] memory shares
        )
    {
        require(
            proposalStatus[trackId] == ProposalStatus.Finalized,
            "Agreement not finalized"
        );

        Contributor[] storage list = contributors[trackId];

        wallets = new address[](list.length);
        shares = new uint16[](list.length);

        for (uint256 i = 0; i < list.length; i++) {
            wallets[i] = list[i].wallet;
            shares[i] = list[i].shareBps;
        }
    }

    // --------------------------------------------------
    // Publication event helper
    // --------------------------------------------------

    function _emitPublished(uint256 trackId) private {
        Track storage t = tracks[trackId];

        emit TrackPublished(
            trackId,
            t.artist,
            t.title,
            t.metadataCID,
            t.encryptedAudioCID,
            t.originalFileHash,
            t.price
        );
    }

    // --------------------------------------------------
    // Contributor information
    // --------------------------------------------------

    function getContributorDetails(
        uint256 trackId
    )
        external
        view
        returns (
            address[] memory wallets,
            uint16[] memory shares,
            bool[] memory responded,
            bool[] memory accepted
        )
    {
        require(
            tracks[trackId].artist != address(0),
            "Track does not exist"
        );

        Contributor[] storage list = contributors[trackId];

        wallets = new address[](list.length);
        shares = new uint16[](list.length);
        responded = new bool[](list.length);
        accepted = new bool[](list.length);

        for (uint256 i = 0; i < list.length; i++) {
            wallets[i] = list[i].wallet;
            shares[i] = list[i].shareBps;
            responded[i] = list[i].responded;
            accepted[i] = list[i].accepted;
        }
    }
}

