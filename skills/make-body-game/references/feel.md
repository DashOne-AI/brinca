# What makes a body game feel right

Learned from making several of them.

**Steady before fast.** Raw points tremble. Smooth slow movement a lot and fast movement little (`track.js` does). Never let a tremble change a choice: keep the current target until another is clearly nearer (`chooser`).

**React first, correct later.** People feel a delay of a tenth of a second. Make the hit when a move is likely, then fix its name when it is certain.

**One hand is easier than two.** For choosing, use one hand, put every button on that hand's side, make targets at least a sixth of the screen high, and let resting for 0.85 s choose. Carrying things across the screen is hard; let them fly there.

**Close is enough.** Generous distances and time windows, more so for children. With children nobody loses.

**Say what the camera needs.** Kicks need the feet in view; the rest works from the waist up. Offer the wide lens. Let the arms come down before they can start the next round.

**Do not tire people.** Rounds of 45 to 115 s. Avoid arms held high.

**Always by touch too.** Many people open the game where there is no camera.

**Weight.** The tracker is nine tenths of a camera game. It loads when somebody chooses the camera, never on the title screen for touch players. Draw characters as one joined mesh each, repeat crowds with `InstancedMesh`, and move many things in the shader.

**Do not reproduce** known characters, teams, logos or songs. Old carols and folk tunes in the public domain are fine.
