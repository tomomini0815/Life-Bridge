
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingScreen } from '@/components/ui/LoadingScreen';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();

    if (loading) {
        return <LoadingScreen />;
    }

    if (!user) {
        // Preserve a procedure deep link (?task=…) across the
        // login redirect so a push tap while logged out still
        // lands on the task afterwards.
        try {
            const params = new URLSearchParams(window.location.search);
            if (params.get('task')) {
                sessionStorage.setItem('lifebridge_pending_task_link', window.location.search);
            }
        } catch { /* ignore */ }
        return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
}
