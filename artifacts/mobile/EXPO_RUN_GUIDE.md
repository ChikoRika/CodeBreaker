# Expo Run Guide (Other Computers)

This project can be shared to other devices/computers using Expo.

## 1) Start the Expo server on the host machine

From workspace root:

- `pnpm mobile:dev:tunnel` (recommended for different networks)
- `pnpm mobile:dev:lan` (same Wi-Fi/network only)
- `pnpm mobile:dev:local` (host machine only)

## 2) Open from another computer/phone

- Install **Expo Go** on the target device (phone/tablet), or use Expo web/dev tools if applicable.
- Scan the QR code shown in the terminal.
- If QR is not available, open the URL manually shown by Expo.

## 3) Which mode should I use?

- `tunnel`: Works even across different networks; easiest for sharing.
- `lan`: Fastest on the same local network.
- `local`: For debugging only on the same computer.

## 4) Troubleshooting

- If connection fails, switch from `lan` to `tunnel`.
- Keep port `8081` available on the host machine.
- If firewall blocks access, allow Node.js/Expo through firewall.
- If Metro cache issues occur: rerun with `pnpm --filter @workspace/mobile exec expo start --clear --tunnel --port 8081`.
