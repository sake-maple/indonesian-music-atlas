import { ref } from 'vue';

/** The panel sits beside the map, not under it. In step with 860px in style.css. */
const roomy = matchMedia('(min-width:860px)');
export const wide = ref(roomy.matches);
roomy.addEventListener('change', () => {
  wide.value = roomy.matches;
});

/** Room for 40 cassettes side by side. */
const roomiest = matchMedia('(min-width:1240px)');
export const huge = ref(roomiest.matches);
roomiest.addEventListener('change', () => {
  huge.value = roomiest.matches;
});
