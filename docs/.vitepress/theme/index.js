import { onMounted, watch, nextTick } from 'vue';
import { useRoute } from 'vitepress';
import Theme from 'vitepress/theme';
import mediumZoom from 'medium-zoom';
import './style.css';

export default {
  extends: Theme,
  setup() {
    const route = useRoute();
    // Un clic sur un diagramme ou une capture l'affiche en grand.
    const zoom = () => mediumZoom('.vp-doc img[src$=".png"]', { background: 'var(--vp-c-bg)', margin: 12 });
    onMounted(zoom);
    watch(() => route.path, () => nextTick(zoom));
  },
};
