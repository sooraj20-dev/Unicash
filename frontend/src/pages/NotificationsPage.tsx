import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import {
  Bell, CheckCheck, Trash2, Wrench, AlertTriangle, FileText,
  DollarSign, Fuel, Check, ArrowRight
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { Button, EmptyState, Badge } from '../components/ui';
import type { NotificationType } from '../types';

const getNotificationIcon = (type: NotificationType) => {
  switch (type) {
    case 'maintenance_due':
    case 'service_reminder':
      return <Wrench size={18} className="text-warn" />;
    case 'maintenance_overdue':
      return <AlertTriangle size={18} className="text-danger" />;
    case 'insurance_expiry':
    case 'puc_expiry':
    case 'document_expiry':
      return <FileText size={18} className="text-danger" />;
    case 'budget_warning':
      return <DollarSign size={18} className="text-warn" />;
    case 'mileage_update':
      return <Fuel size={18} className="text-accent-primary" />;
    default:
      return <Bell size={18} className="text-accent-secondary" />;
  }
};

const getRelatedRoute = (type: NotificationType): string => {
  switch (type) {
    case 'maintenance_due':
    case 'maintenance_overdue':
    case 'service_reminder':
      return '/maintenance';
    case 'insurance_expiry':
    case 'puc_expiry':
    case 'document_expiry':
      return '/documents';
    case 'budget_warning':
      return '/expenses';
    case 'mileage_update':
      return '/fuel';
    default:
      return '/';
  }
};

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
  } = useStore();

  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const sorted = useMemo(() => {
    return [...notifications]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((n) => {
        if (filter === 'unread') return !n.isRead;
        if (filter === 'read') return n.isRead;
        return true;
      });
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="text-sm text-text-secondary">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="secondary"
            icon={<CheckCheck size={16} />}
            onClick={() => {
              markAllNotificationsRead();
              toast.success('All notifications marked as read');
            }}
          >
            Mark All as Read
          </Button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2">
        {(['all', 'unread', 'read'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors ${
              filter === tab
                ? 'bg-accent-primary/10 border-accent-primary text-accent-primary'
                : 'bg-bg-panel border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab}
            {tab === 'unread' && unreadCount > 0 && (
              <span className="ml-1.5 px-1.5 py-0.2 bg-danger text-white rounded-full text-[10px]">
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      {sorted.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Bell size={40} />}
            title={filter === 'unread' ? 'No unread notifications' : 'No notifications'}
            description="Alerts for maintenance due dates, document expiry, and budget thresholds will appear here."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((notif) => {
            let timeAgo = '';
            try {
              timeAgo = formatDistanceToNow(parseISO(notif.createdAt), { addSuffix: true });
            } catch {
              timeAgo = notif.createdAt;
            }

            return (
              <div
                key={notif.id}
                className={`card flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  !notif.isRead ? 'border-accent-primary/40 bg-bg-elevated/70' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-bg-secondary border border-border flex-shrink-0">
                    {getNotificationIcon(notif.type)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      {!notif.isRead && <span className="w-2 h-2 rounded-full bg-accent-primary flex-shrink-0" />}
                      <h3 className={`text-sm ${!notif.isRead ? 'font-semibold text-text-primary' : 'font-medium text-text-secondary'}`}>
                        {notif.title}
                      </h3>
                      {!notif.isRead && <Badge variant="success">New</Badge>}
                    </div>
                    <p className="text-sm text-text-secondary mt-1">{notif.message}</p>
                    <span className="text-xs text-text-secondary/70 mt-1.5 block">{timeAgo}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:flex-shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (!notif.isRead) markNotificationRead(notif.id);
                      navigate(getRelatedRoute(notif.type));
                    }}
                    icon={<ArrowRight size={14} />}
                  >
                    View
                  </Button>
                  {!notif.isRead && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        markNotificationRead(notif.id);
                        toast.success('Marked as read');
                      }}
                      icon={<Check size={14} />}
                    >
                      Read
                    </Button>
                  )}
                  <button
                    onClick={() => {
                      dismissNotification(notif.id);
                      toast.success('Notification dismissed');
                    }}
                    className="p-2 rounded-lg text-text-secondary hover:text-danger hover:bg-bg-elevated transition-colors"
                    title="Dismiss"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
