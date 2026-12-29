import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {Central} from './pages/Central';
import {AppProvider} from './context/AppContext';
import {ToastContainer} from './components/ui/ToastContainer';
import {sampleMode} from './environment';
import './index.css';

const root=createRoot(document.getElementById('root')!);
if (/^\/classic(?:\/|$)/.test(location.pathname)) {
  void import('./App').then(({default:Classic})=>root.render(<Classic/>));
} else {
  root.render(<AppProvider>
    <BrowserRouter basename={sampleMode?'/app/preview':'/app'}>
      <Central/>
      <ToastContainer/>
    </BrowserRouter>
  </AppProvider>);
}
