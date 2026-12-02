import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useBrandVersion } from './context/brandVersion';
import { MotionConfig } from 'motion/react';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { UIFeedbackProvider } from './context/UIFeedbackContext';
import { NotificationProvider } from './context/NotificationContext';
import { AdminPendingCountsProvider } from './context/AdminPendingCountsContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Cars from './pages/Cars';
import CarDetail from './pages/CarDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import MyBookings from './pages/MyBookings';
import RateBookings from './pages/RateBookings';
import MyFavorites from './pages/MyFavorites';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import ConsignmentRegister from './pages/ConsignmentRegister';
import Help from './pages/Help';
import NotFound from './pages/NotFound';

// Admin and consignor pages are only ever reached by those roles, and
// together they're the bulk of the app's code — lazy-loading them keeps
// the public-facing bundle (Home/Cars/Car Detail) small for everyone else.
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const Analytics = lazy(() => import('./pages/admin/Analytics'));
const AddCar = lazy(() => import('./pages/admin/AddCar'));
const ManageDrivers = lazy(() => import('./pages/admin/ManageDrivers'));
const ManageCars = lazy(() => import('./pages/admin/ManageCars'));
const ManageArchivedCars = lazy(() => import('./pages/admin/ManageArchivedCars'));
const ManageBookings = lazy(() => import('./pages/admin/ManageBookings'));
const PickupDesk = lazy(() => import('./pages/admin/PickupDesk'));
const BookingsCalendar = lazy(() => import('./pages/admin/BookingsCalendar'));
const ManageClients = lazy(() => import('./pages/admin/ManageClients'));
const ManageConsignments = lazy(() => import('./pages/admin/ManageConsignments'));
const ManageAvailabilityRequests = lazy(() => import('./pages/admin/ManageAvailabilityRequests'));
const RateClients = lazy(() => import('./pages/admin/RateClients'));
const ManageReviews = lazy(() => import('./pages/admin/ManageReviews'));
const GpsTracking = lazy(() => import('./pages/admin/GpsTracking'));
const DeliverySettings = lazy(() => import('./pages/admin/DeliverySettings'));
const Locations = lazy(() => import('./pages/admin/Locations'));
const BrandSettings = lazy(() => import('./pages/admin/BrandSettings'));
const Appointments = lazy(() => import('./pages/admin/Appointments'));
const ExpiringDocuments = lazy(() => import('./pages/admin/ExpiringDocuments'));
const AdminAccount = lazy(() => import('./pages/admin/AdminAccount'));
const ConsignorDashboard = lazy(() => import('./pages/consignor/ConsignorDashboard'));
const AddVehicle = lazy(() => import('./pages/consignor/AddVehicle'));
const ConsignorGpsTracking = lazy(() => import('./pages/consignor/GpsTracking'));

const PageLoading = () => (
  <div style={{ padding: '60px', textAlign: 'center', color: '#b0b3b8', fontSize: '14px' }}>
    Loading...
  </div>
);

function App() {
  // Read, not used. This is the line that makes the operator's own name
  // appear: the brand values live on a module object that BrandProvider
  // mutates, and mutating an object tells React nothing. Consuming the
  // version here re-renders this component, which recreates every element
  // below it, which is what finally puts the new name on the screen.
  //
  // Deleting it looks safe and is not: everything keeps working except
  // that a renamed business shows the built-in name until a page reload.
  useBrandVersion();

  return (
    <MotionConfig reducedMotion="user">
    <ThemeProvider>
      <UIFeedbackProvider>
      <AuthProvider>
        <NotificationProvider>
        <AdminPendingCountsProvider>
        <BrowserRouter>
          {/* Inside the Router, because it keys itself on the path so a
              crash on one page does not follow somebody to the next. */}
          <ErrorBoundary>
          <Suspense fallback={<PageLoading />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<><Navbar /><Home /></>} />
            <Route path="/cars" element={<><Navbar /><Cars /></>} />
            <Route path="/cars/:id" element={<><Navbar /><CarDetail /></>} />
            <Route path="/login" element={<><Navbar /><Login /></>} />
            <Route path="/register" element={<><Navbar /><Register /></>} />
            <Route path="/forgot-password" element={<><Navbar /><ForgotPassword /></>} />

            <Route path="/help" element={<><Navbar /><Help /></>} />

            {/* Client-only Routes */}
            <Route
              path="/my-bookings"
              element={
                <ProtectedRoute allowedRoles={['user']}>
                  <><Navbar /><MyBookings /></>
                </ProtectedRoute>
              }
            />
            <Route path="/dashboard" element={<Navigate to="/my-bookings" replace />} />
            <Route
              path="/my-bookings/rate"
              element={
                <ProtectedRoute allowedRoles={['user']}>
                  <><Navbar /><RateBookings /></>
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-favorites"
              element={
                <ProtectedRoute allowedRoles={['user']}>
                  <><Navbar /><MyFavorites /></>
                </ProtectedRoute>
              }
            />
            {/* Not allowedRoles={['user']}: a host has notifications too,
                and theirs are the ones about their own vehicles. */}
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <><Navbar /><Notifications /></>
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <><Navbar /><Profile /></>
                </ProtectedRoute>
              }
            />

            {/* A host's own pages.

                The role stored on the account is still 'consignor' — see
                models/User.js — because renaming a role value is a
                migration across live accounts that no reader benefits
                from. What people read says host. */}
            <Route
              path="/host"
              element={
                <ProtectedRoute allowedRoles={['consignor']}>
                  <><Navbar /><ConsignorDashboard /></>
                </ProtectedRoute>
              }
            />
            <Route
              path="/host/add-vehicle"
              element={
                <ProtectedRoute allowedRoles={['consignor']}>
                  <><Navbar /><AddVehicle /></>
                </ProtectedRoute>
              }
            />
            <Route
              path="/host/gps-tracking"
              element={
                <ProtectedRoute allowedRoles={['consignor']}>
                  <><Navbar /><ConsignorGpsTracking /></>
                </ProtectedRoute>
              }
            />
            <Route path="/host/apply" element={<><Navbar /><ConsignmentRegister /></>} />

            {/* The old paths, kept for good. Every notification sent
                before today links to one of them, and those rows are not
                rewritten — a message from last month must still open the
                page it was about. */}
            <Route path="/consignor" element={<Navigate to="/host" replace />} />
            <Route path="/consignor/add-vehicle" element={<Navigate to="/host/add-vehicle" replace />} />
            <Route path="/consignor/gps-tracking" element={<Navigate to="/host/gps-tracking" replace />} />
            <Route path="/consignment/register" element={<Navigate to="/host/apply" replace />} />

            {/* Admin-only Routes (AdminLayout renders its own top bar/sidebar) */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/add-car"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AddCar />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/drivers"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageDrivers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/manage-cars"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageCars key="active" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/gps-tracking"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <GpsTracking />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/delivery"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DeliverySettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/locations"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Locations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/brand"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <BrandSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/appointments"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Appointments />
                </ProtectedRoute>
              }
            />
            {/* Same component as Manage Cars in drafts mode, so Edit, Publish
                and every modal behave identically on both pages. */}
            <Route
              path="/admin/draft-cars"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageCars key="drafts" view="drafts" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/archived-cars"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageArchivedCars />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/manage-bookings"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageBookings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/pickups"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <PickupDesk />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bookings-calendar"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <BookingsCalendar />
                </ProtectedRoute>
              }
            />
              <Route
              path="/admin/manage-clients"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageClients />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/manage-consignments"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageConsignments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/availability-requests"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageAvailabilityRequests />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/rate-clients"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <RateClients />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/manage-reviews"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageReviews />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/expiring-documents"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ExpiringDocuments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/account"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAccount />
                </ProtectedRoute>
              }
            />

            {/* Catch-all */}
            <Route path="*" element={<><Navbar /><NotFound /></>} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
        </AdminPendingCountsProvider>
        </NotificationProvider>
      </AuthProvider>
      </UIFeedbackProvider>
    </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
