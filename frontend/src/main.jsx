import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { BrowserRouter } from 'react-router-dom'
import StoreContextProvider from './Context/StoreContext'
// Leaflet CSS and icon fix (importing only if package is installed at runtime)
(async ()=>{
  try {
    const L = await import('leaflet');
    await import('leaflet/dist/leaflet.css');
    // fix icon paths
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: (await import('leaflet/dist/images/marker-icon-2x.png')).default,
      iconUrl: (await import('leaflet/dist/images/marker-icon.png')).default,
      shadowUrl: (await import('leaflet/dist/images/marker-shadow.png')).default
    });
  } catch (e) {
    // leaflet not installed yet — ignore until user installs it
  }
})();

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <StoreContextProvider>
      <App />
    </StoreContextProvider>
  </BrowserRouter>,
)
