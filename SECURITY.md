# Security

Please report a vulnerability in private: open the **Security** tab of this repository and choose **Report a vulnerability**. Do not open a public issue for it.

What to know when you use the kit:

- **Camera.** Pictures are read on the player's device, on a separate thread, and are never saved or sent. A finished game makes no requests to other sites; `motion_arcade.py check` looks for any.
- **Libraries.** They come from npm and Google over HTTPS and are used only when their SHA-256 matches the one written in `motion_arcade.py`.
- **`trained.js` is code.** Use one only from somebody you trust, or ask for their `recordings.json` instead, which is plain data, and train from it in the studio.
- **Recordings** hold positions of joints. They are still personal: ask before keeping or sharing them.
- **`serve`** is for trying games on your own computer. It listens only there.
