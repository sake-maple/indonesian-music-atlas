import { ref } from 'vue';

/** The panel sits beside the map, not under it. In step with 860px in style.css. */
const roomy = matchMedia('(min-width:860px)');
export const wide = ref(roomy.matches);
roomy.addEventListener('change', () => { wide.value = roomy.matches; });
