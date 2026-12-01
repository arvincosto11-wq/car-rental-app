import AdminLayout from '../../components/AdminLayout';
import GpsTrackingView from '../../components/GpsTrackingView';
import usePageTitle from '../../hooks/usePageTitle';

const GpsTracking = () => {
  usePageTitle('GPS Tracking');
  return (
    <AdminLayout activePage="GPS Tracking">
      <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '4px', color: 'var(--rd-ink)' }}>GPS Tracking</h1>
      <p style={{ fontSize: '13px', color: 'var(--rd-ink-muted)', marginBottom: '20px' }}>
        Live positions across every listed vehicle.
      </p>
      <GpsTrackingView />
    </AdminLayout>
  );
};

export default GpsTracking;
