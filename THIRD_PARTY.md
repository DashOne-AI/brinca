# Third-party work

None of it is stored in this repository. `body_games.py` downloads each file from its official home, checks its SHA-256 and copies it into the game that needs it, together with a `NOTICE.txt`.

| What                                                                    | Version   | License    | From                                      |
| ----------------------------------------------------------------------- | --------- | ---------- | ----------------------------------------- |
| [three.js](https://threejs.org)                                         | 0.180.0   | MIT        | npm `three`                               |
| [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe) (Google) | 0.10.21   | Apache 2.0 | npm `@mediapipe/tasks-vision`             |
| Pose Landmarker Lite model (Google)                                     | float16/1 | Apache 2.0 | `storage.googleapis.com/mediapipe-models` |

`kit/brain.js` holds a small network trained for this project on simulated boxers. No recordings of people were used.

The carols in `kit/songs-carols.js` (Jingle Bells, Deck the Halls, Jolly Old Saint Nicholas) are in the public domain. All other music is original.

The idea of playing with your whole body in a browser owes a lot to Snowbody by Max Leiter. No code or art from it is used here.
