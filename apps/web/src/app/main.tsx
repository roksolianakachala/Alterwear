import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { RequireManager } from '@/entities/session/require-manager';
import { RequireSession } from '@/entities/session/require-session';
import { SessionProvider } from '@/entities/session/session';
import { AccountPage } from '@/pages/account-page';
import { BookingPage } from '@/pages/booking-page';
import { BookingsPage } from '@/pages/bookings-page';
import { CatalogPage } from '@/pages/catalog-page';
import { ConstructorPage } from '@/pages/constructor-page';
import { CostumePage } from '@/pages/costume-page';
import { ErrorPage } from '@/pages/error-page';
import { FavoritesPage } from '@/pages/favorites-page';
import { HomePage } from '@/pages/home-page';
import { LoginPage } from '@/pages/login-page';
import { LooksPage } from '@/pages/looks-page';
import { ManagerBookingPage } from '@/pages/manager-booking-page';
import { ManagerBookingsPage } from '@/pages/manager-bookings-page';
import { ManagerItemsPage } from '@/pages/manager-items-page';
import { ManagerReviewsPage } from '@/pages/manager-reviews-page';
import { MatchingPage } from '@/pages/matching-page';
import { MeasurementsPage } from '@/pages/measurements-page';
import { NewPasswordPage } from '@/pages/new-password-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { NotificationsPage } from '@/pages/notifications-page';
import { ApiError } from '@/shared/api/http';
import { AccountLayout } from '@/widgets/account-layout';
import { Layout } from '@/widgets/layout';
import { ManagerLayout } from '@/widgets/manager-layout';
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
      { path: 'constructor', element: <ConstructorPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'new-password', element: <NewPasswordPage /> },
      {
        element: <RequireSession />,
        children: [
          {
            element: <AccountLayout />,
            children: [
              { path: 'bookings', element: <BookingsPage /> },
              { path: 'favorites', element: <FavoritesPage /> },
              { path: 'looks', element: <LooksPage /> },
              { path: 'measurements', element: <MeasurementsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'account', element: <AccountPage /> },
            ],
          },
          { path: 'bookings/:id', element: <BookingPage /> },
          {
            path: 'manager',
            element: <RequireManager />,
            children: [
              {
                element: <ManagerLayout />,
                children: [
                  { index: true, element: <Navigate to="bookings" replace /> },
                  { path: 'bookings', element: <ManagerBookingsPage /> },
                  { path: 'bookings/:id', element: <ManagerBookingPage /> },
                  { path: 'items', element: <ManagerItemsPage /> },
                  { path: 'reviews', element: <ManagerReviewsPage /> },
                  {
                    path: 'analytics',
                    // Бібліотека графіків велика, тому вантажиться лише разом із цією сторінкою.
                    lazy: async () => ({ Component: (await import('@/pages/manager-analytics-page')).ManagerAnalyticsPage }),
                  },
                ],
              },
            ],
          },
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
