import { BrowserRouter, Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import Home from './pages/Home';
import Vehicles from './pages/Vehicles';
import VehicleDetail from './pages/VehicleDetail';
import Placeholder from './pages/Placeholder';
import NotFound from './pages/NotFound';

// Public site only. Admin routes are added in a later step behind a login guard.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="vehicles" element={<Vehicles />} />
          <Route path="vehicles/:slug" element={<VehicleDetail />} />
          <Route path="services" element={<Placeholder titleKey="nav.services" />} />
          <Route path="catalog" element={<Placeholder titleKey="nav.catalog" />} />
          <Route path="about" element={<Placeholder titleKey="nav.about" />} />
          <Route path="contact" element={<Placeholder titleKey="nav.contact" />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
