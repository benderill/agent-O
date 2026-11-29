// initialize.html (step 2): the tiles, "Your turn", the four strategies and best practice. Grows with B4 to B6.
import { initTiles, tilesHtml } from './problem-tiles.js';

document.getElementById('choiceTiles').innerHTML = tilesHtml(initTiles(), 'Your choices');
