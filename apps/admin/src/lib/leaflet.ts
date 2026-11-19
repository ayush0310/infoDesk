/**
 * Leaflet-Geoman expects a global `L` when it loads. Importing this module first sets it
 * (ES modules run in import order), then the map editor imports Geoman.
 */
import L from 'leaflet';

(window as unknown as { L: typeof L }).L = L;

export default L;
