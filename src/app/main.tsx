import '@fontsource/ibm-plex-sans-arabic/300.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-mono/300.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@/design-system/styles/base.css';
import '@/design-system/styles/hud.css';
import '@/design-system/styles/sheet.css';
import '@/design-system/styles/scene.css';
import { bootstrap } from './compositionRoot';

const container = document.getElementById('root');
if (container) void bootstrap(container);
