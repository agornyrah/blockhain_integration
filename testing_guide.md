# LandBlock Testing Guide

This guide provides a step-by-step approach to testing the LandBlock application, specifically focusing on the **Land Registration** and **Land Transfer** flows with Blockchain integration.

## Prerequisites

1.  **Environment Running:**
    *   `npx hardhat node` (Terminal 1)
    *   `npm run server` (Terminal 2)
    *   `npm run client` (Terminal 3)
2.  **Metamask Installed:** Ensure you have the Metamask browser extension installed.
3.  **Local Network Configured:**
    *   Network Name: `Localhost 8545`
    *   RPC URL: `http://127.0.0.1:8545`
    *   Chain ID: `31337`
    *   Currency Symbol: `ETH`

## Step 1: Setup Metamask Accounts

You need at least two accounts in Metamask to test the transfer functionality.

1.  **Import Account 1 (Owner):**
    *   Copy the **Private Key** of `Account #0` from the `npx hardhat node` terminal output.
    *   In Metamask -> Click Circle Icon -> Import Account -> Paste Private Key.
    *   Name it "Land Owner".
2.  **Import Account 2 (Recipient):**
    *   Copy the **Private Key** of `Account #1` from the terminal output.
    *   Import into Metamask.
    *   Name it "Land Buyer".

## Step 2: Create Application Users

You need two registered users in the web application to map to the blockchain wallets.

1.  **Register User A (Owner):**
    *   Open `http://localhost:3000/register.html`.
    *   Username: `owner1`
    *   Email: `owner@test.com`
    *   Password: `password123`
    *   Submit.
2.  **Register User B (Recipient):**
    *   Open `http://localhost:3000/register.html` (Incognito window or logout first).
    *   Username: `buyer1`
    *   Email: `buyer@test.com`
    *   Password: `password123`
    *   Submit.

## Step 3: Register Land (User A)

1.  **Login as User A:**
    *   Go to `http://localhost:3000/login.html`.
    *   Login with `owner@test.com`.
2.  **Connect Wallet:**
    *   Ensure Metamask is set to **Account 1 (Land Owner)**.
3.  **Register Property:**
    *   Navigate to **Register Property** page.
    *   **Address:** `123 Blockchain Blvd` (Make this unique).
    *   **Size:** `500`
    *   **Type:** `Residential`
    *   Click **Register Property**.
4.  **Confirm Transaction:**
    *   Metamask will pop up asking to confirm the `registerLand` transaction.
    *   Click **Confirm**.
5.  **Verify:**
    *   Wait for the "Property successfully registered!" toast.
    *   Go to **Dashboard** or **My Properties**. You should see the property listed with status `Registered`.

## Step 4: Transfer Land (User A -> User B)

1.  **Navigate to Transfer:**
    *   Click on **Transfer Property** in the sidebar.
2.  **Fill Transfer Form:**
    *   **Select Property:** Choose `123 Blockchain Blvd`.
    *   **Recipient Email:** Enter `buyer@test.com` (User B's email).
    *   **Recipient Wallet:** Copy and paste the address of **Account 2 (Land Buyer)** from Metamask.
3.  **Initiate Transfer:**
    *   Click **Initiate Transfer**.
    *   A confirmation modal will appear showing the property and recipient details.
4.  **Confirm & Sign:**
    *   Click **Confirm & Sign**.
    *   Metamask will pop up for the `transferOwnership` transaction.
    *   Click **Confirm**.
5.  **Success:**
    *   Wait for the "Transfer complete!" toast.
    *   The page will reload. The property should no longer appear in the dropdown (or appear in history).

## Step 5: Verify Ownership Change (User B)

1.  **Switch Users:**
    *   Logout of User A.
    *   Login as **User B** (`buyer@test.com`).
2.  **Check Dashboard:**
    *   Go to **Dashboard** or **My Properties**.
    *   You should now see `123 Blockchain Blvd` listed under User B's properties.
3.  **Check History:**
    *   Go to **Transfer Property** page.
    *   Check the **Transfer History** section (if implemented) to see the incoming transfer.

## Troubleshooting

*   **"Property not found on Blockchain":** Ensure the address you typed during registration matches *exactly* what is stored. The lookup is case-sensitive.
*   **Metamask Error:** Reset your Metamask account (Settings -> Advanced -> Clear Activity Tab Data) if you restarted the hardhat node, as the nonce will be out of sync.
*   **Transaction Stuck:** Check the `npx hardhat node` terminal for errors.
