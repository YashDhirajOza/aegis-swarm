# AEGIS-SWARM: a drone swarm that stops missiles, in your browser

<p align="center"><img src="docs/demo.webp" alt="Thirty-five drones dividing an incoming missile salvo between them, with the radar scope and threat list" width="100%"></p>

A 3D simulation of one defence idea: instead of one large interceptor, a swarm of small drones meets every incoming missile. Pick an attack, watch the swarm share out the targets, and replay the fight afterwards.

## What you can do

- **Choose from 5 attacks:** a hypersonic missile in S-turns, a low cruise salvo, a steep ballistic dive, a warhead that splits into 3, and a 360° saturation attack
- **Watch 35 drones** (you can change the number) take roles: lead, strike, wingman, laser and reserve. Each missile gets at least 2 drones
- **See real guidance math:** drones steer with augmented proportional navigation (N = 4.4), the standard method to hit a moving target
- **Switch the way to stop a missile:** ram it, explode next to it, or heat it with a laser
- **Use 5 cameras:** orbit, drone first-person, missile seeker, base, and an automatic director
- **Also:** radar scope, infrared view, seeker picture-in-picture, sound generated in code, replay of the last seconds, and a debrief after each fight

**[Open the simulation](https://aegis-swarm-eight.vercel.app)** in a browser, no install needed. A phone works, but a desktop with a mouse is better: you can drag to orbit and use the keys below.

## Run it

```bash
npm install
npm run dev        # then open http://localhost:5173
```

| Key | Does |
|---|---|
| `Space` | Pause |
| `L` | Launch |
| `C` | Next camera |
| `T` | Infrared view |
| `P` | Seeker picture-in-picture |
| `G` | Labels |
| `H` | Show or hide the panels |
| Drag | Turn the view |

## Built with

React 18, TypeScript, Three.js and Tailwind CSS on Vite. About 7,500 lines.

## Limits

This is a simulation to look at, not a weapons model. Speeds, turn rates and hits are simplified, and every number on screen comes from the simulation itself.

---

By [Yash Oza](https://yash-oza.vercel.app), data science student in Ahmedabad · [more projects](https://github.com/YashDhirajOza)
