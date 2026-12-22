import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { RequireSession } from '@/entities/session/require-session';
import { SessionProvider } from '@/entities/session/session';
import { BookingPage } from '@/pages/booking-page';
import { BookingsPage } from '@/pages/bookings-page';
import { CatalogPage } from '@/pages/catalog-page';
import { CostumePage } from '@/pages/costume-page';
import { ErrorPage } from '@/pages/error-page';
import { HomePage } from '@/pages/home-page';
import { LoginPage } from '@/pages/login-page';
import { MatchingPage } from '@/pages/matching-page';
import { MeasurementsPage } from '@/pages/measurements-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { ApiError } from '@/shared/api/http';
import { Layout } from '@/widgets/layout';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Помилку в самому запиті повтор не виправить, збій сервера чи мережі може.
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'costumes/:id', element: <CostumePage /> },
      { path: 'matching', element: <MatchingPage /> },
      { path: 'login', element: <LoginPage /> },
      {
        element: <RequireSession />,
        children: [
          { path: 'bookings', element: <BookingsPage /> },
          { path: 'bookings/:id', element: <BookingPage /> },
          { path: 'measurements', element: <MeasurementsPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>
  </StrictMode>,
);
