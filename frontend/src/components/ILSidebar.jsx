import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSidebar } from '../contexts/SidebarContext';
import { useSidebarAnimation } from '../hooks/useSidebarAnimation';
import {
  HomeIcon,
  LearnIcon,
  LiveClassIcon,
  PersonalizedIcon,
  PlanIcon,
  WindowIcon,
  IlMarkIcon,
} from '../assets/sidebar/SidebarIcons';
import logoWhiteUrl from '../assets/sidebar/IL_Logo_white.svg';

const NAV = [
  { id: 'home', label: 'Home', Icon: HomeIcon, to: '/', iconW: 20, iconH: 17 },
  {
    id: 'personalized',
    label: 'Personalized Learning',
    title: 'Personalized Learning',
    Icon: PersonalizedIcon,
    to: '/learn/personalized-learning',
    iconW: 22,
    iconH: 22,
  },
  {
    id: 'learn',
    label: 'Learn',
    Icon: LearnIcon,
    to: '/learn',
    iconW: 22,
    iconH: 20,
  },
  {
    id: 'live-classes',
    label: 'Live Classes',
    Icon: LiveClassIcon,
    to: '/live-classes',
    iconW: 20,
    iconH: 20,
  },
  {
    id: 'quiz',
    label: 'Test',
    Icon: PlanIcon,
    to: '/quiz',
    iconW: 20,
    iconH: 20,
  },
];

export default function ILSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { expanded, toggle } = useSidebar();
  const { animatedExpanded, showLabels } = useSidebarAnimation(expanded, false);

  return (
    <aside
      className={`il-sidebar${animatedExpanded ? ' is-expanded' : ''}`}
      aria-label="Infinity Learn navigation"
      aria-expanded={animatedExpanded}
    >
      <div className="il-sidebar-header">
        <button
          type="button"
          className="il-logo"
          title="Infinity Learn"
          onClick={() => navigate('/')}
        >
          {showLabels ? (
            <img
              className="il-logo-wordmark"
              src={logoWhiteUrl}
              alt="Infinity Learn"
              width={113}
              height={40}
            />
          ) : (
            <IlMarkIcon className="il-logo-mark-svg" width={29} height={32} />
          )}
        </button>

        <button
          type="button"
          className="il-sidebar-toggle"
          onClick={toggle}
          aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          title={expanded ? 'Minimize menu' : 'Expand menu'}
        >
          {showLabels && (
            <span className="il-sidebar-toggle-label">Minimize Menu</span>
          )}
          <WindowIcon className="il-sidebar-toggle-svg" width={17} height={14} />
        </button>
      </div>

      <nav className={`il-nav${animatedExpanded ? ' is-expanded' : ''}`}>
        {NAV.map((item) => {
          const path = location.pathname;
          let isActive = false;
          if (item.to === '/') {
            isActive = path === '/';
          } else if (item.id === 'learn') {
            // Don't highlight Learn when on Personalized Learning
            isActive =
              path.startsWith('/learn') &&
              !path.startsWith('/learn/personalized-learning');
          } else {
            isActive = path.startsWith(item.to);
          }

          const className = `il-nav-item${isActive ? ' is-active' : ''}${
            animatedExpanded ? ' is-expanded' : ''
          }`;
          const { Icon } = item;

          return (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.to === '/'}
              className={className}
              title={item.title || item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="il-nav-icon" aria-hidden="true">
                <Icon width={item.iconW} height={item.iconH} />
              </span>
              {showLabels ? (
                <span className="il-nav-label">{item.label}</span>
              ) : (
                <span className="il-nav-sr">{item.title || item.label}</span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
