// Built on its own as dist/scene3d.js, so the page and the 2D diagram load
// first and three.js only downloads on devices that can show it.
import { createScene3D } from './scene3d.js';
window.PlantCell3D = { createScene3D };
