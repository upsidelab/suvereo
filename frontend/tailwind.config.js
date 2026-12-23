/** @type {import('tailwindcss').Config} */

// Colours are CSS variables holding hex values (src/styles/tokens.css), so opacity modifiers such as
// `bg-primary/90` are mixed in the browser.
const token = (name) => `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

export default {
	darkMode: ["selector", '[data-theme="dark"]'],
	content: [
		'./pages/**/*.{ts,tsx}',
		'./components/**/*.{ts,tsx}',
		'./app/**/*.{ts,tsx}',
		'./src/**/*.{ts,tsx}',
	],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: ['var(--font-sans)'],
  			mono: ['var(--font-mono)'],
  		},
  		fontSize: {
  			caption: ['12px', { lineHeight: '16px' }],
  			small: ['13px', { lineHeight: '18px' }],
  			body: ['14px', { lineHeight: '20px' }],
  			lead: ['15px', { lineHeight: '22px', letterSpacing: '-0.01em' }],
  			chat: ['15px', { lineHeight: '26px' }],
  			code: ['13px', { lineHeight: '20px' }],
  			title: ['18px', { lineHeight: '26px', letterSpacing: '-0.015em' }],
  			page: ['28px', { lineHeight: '34px', letterSpacing: '-0.03em' }],
  			display: ['36px', { lineHeight: '44px', letterSpacing: '-0.02em' }],
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)',
  			xs: 'var(--radius-xs)',
  			badge: 'var(--radius-badge)',
  			nav: 'var(--radius-nav)',
  			control: 'var(--radius-control)',
  			card: 'var(--radius-card)',
  			tray: 'var(--radius-tray)',
  			hero: 'var(--radius-hero)',
  			composer: 'var(--radius-composer)',
  		},
  		boxShadow: {
  			lift: 'var(--shadow-lift)',
  			panel: 'var(--shadow-panel)',
  			raised: 'var(--shadow-raised)',
  			overlay: 'var(--shadow-overlay)',
  			button: 'var(--shadow-button-primary)',
  			tile: 'var(--shadow-agent-tile)',
  		},
  		transitionDuration: {
  			DEFAULT: 'var(--duration-base)',
  			fast: 'var(--duration-fast)',
  			base: 'var(--duration-base)',
  			moderate: 'var(--duration-moderate)',
  			slow: 'var(--duration-slow)',
  			slower: 'var(--duration-slower)',
  		},
  		transitionTimingFunction: {
  			DEFAULT: 'var(--easing-standard)',
  			standard: 'var(--easing-standard)',
  			enter: 'var(--easing-enter)',
  			exit: 'var(--easing-exit)',
  			emphasized: 'var(--easing-emphasized)',
  		},
  		animationTranslate: {
  			xs: 'var(--distance-xs)',
  			sm: 'var(--distance-sm)',
  			md: 'var(--distance-md)',
  			lg: 'var(--distance-lg)',
  		},
  		animationScale: {
  			enter: 'var(--scale-enter)',
  		},
  		animation: {
  			spin: 'spin var(--duration-loop-spin) linear infinite',
  			pulse: 'pulse var(--duration-loop-pulse) var(--easing-standard) infinite',
  		},
  		// `bg-destructive` is the button's red, too dark for text in the dark theme.
  		textColor: {
  			destructive: {
  				DEFAULT: token('--status-danger-text'),
  				foreground: token('--destructive-foreground'),
  			},
  		},
  		width: {
  			sidebar: 'var(--size-sidebar)',
  			content: 'var(--size-content)',
  		},
  		maxWidth: {
  			content: 'var(--size-content)',
  		},
  		height: {
  			topbar: 'var(--size-topbar)',
  			control: 'var(--size-control)',
  			'control-sm': 'var(--size-control-sm)',
  		},
  		size: {
  			tile: 'var(--size-tile)',
  			avatar: 'var(--size-avatar)',
  			control: 'var(--size-control)',
  		},
  		colors: {
  			background: token('--background'),
  			foreground: token('--foreground'),
  			card: {
  				DEFAULT: token('--card'),
  				foreground: token('--card-foreground')
  			},
  			popover: {
  				DEFAULT: token('--popover'),
  				foreground: token('--popover-foreground')
  			},
  			primary: {
  				DEFAULT: token('--primary'),
  				foreground: token('--primary-foreground')
  			},
  			secondary: {
  				DEFAULT: token('--secondary'),
  				foreground: token('--secondary-foreground')
  			},
  			muted: {
  				DEFAULT: token('--muted'),
  				foreground: token('--muted-foreground')
  			},
  			accent: {
  				DEFAULT: token('--accent'),
  				foreground: token('--accent-foreground')
  			},
  			destructive: {
  				DEFAULT: token('--destructive'),
  				foreground: token('--destructive-foreground')
  			},
  			border: token('--border'),
  			input: token('--input'),
  			ring: token('--ring'),
  			sidebar: {
  				DEFAULT: token('--sidebar-background'),
  				foreground: token('--sidebar-foreground'),
  				primary: token('--sidebar-primary'),
  				'primary-foreground': token('--sidebar-primary-foreground'),
  				accent: token('--sidebar-accent'),
  				'accent-foreground': token('--sidebar-accent-foreground'),
  				border: token('--sidebar-border'),
  				ring: token('--sidebar-ring')
  			},
  			surface: {
  				canvas: token('--surface-canvas'),
  				panel: token('--surface-panel'),
  				side: token('--surface-side'),
  				tray: token('--surface-tray'),
  				hover: token('--surface-hover'),
  				selected: token('--surface-selected'),
  				'selected-subtle': token('--surface-selected-subtle'),
  				inverse: token('--surface-inverse'),
  				overlay: token('--surface-overlay'),
  				raised: token('--surface-raised'),
  			},
  			fg: {
  				primary: token('--text-primary'),
  				secondary: token('--text-secondary'),
  				tertiary: token('--text-tertiary'),
  				placeholder: token('--text-placeholder'),
  				inverse: token('--text-inverse'),
  				selected: token('--text-selected'),
  				link: token('--text-link'),
  			},
  			icon: {
  				DEFAULT: token('--icon-default'),
  				selected: token('--icon-selected'),
  			},
  			line: {
  				hairline: token('--border-hairline'),
  				control: token('--border-control'),
  				input: token('--border-input'),
  			},
  			action: {
  				'secondary': token('--action-secondary-bg'),
  				'secondary-hover': token('--action-secondary-bg-hover'),
  				'outline': token('--action-outline-bg'),
  				'outline-hover': token('--action-outline-bg-hover'),
  				'primary-hover': token('--action-primary-bg-hover'),
  				'destructive-hover': token('--action-destructive-bg-hover'),
  			},
  			brand: {
  				solid: token('--accent-solid'),
  				subtle: token('--accent-subtle'),
  				'on-subtle': token('--accent-on-subtle'),
  				'on-solid': token('--accent-on-solid'),
  				track: token('--accent-track'),
  			},
  			agent: {
  				from: token('--agent-from'),
  				to: token('--agent-to'),
  				on: token('--agent-on'),
  			},
  			status: {
  				'success-dot': token('--status-success-dot'),
  				'success-text': token('--status-success-text'),
  				'success-subtle': token('--status-success-subtle'),
  				'info-dot': token('--status-info-dot'),
  				'info-text': token('--status-info-text'),
  				'info-subtle': token('--status-info-subtle'),
  				'danger-dot': token('--status-danger-dot'),
  				'danger-text': token('--status-danger-text'),
  				'danger-subtle': token('--status-danger-subtle'),
  				'warning-dot': token('--status-warning-dot'),
  				'warning-text': token('--status-warning-text'),
  				'warning-subtle': token('--status-warning-subtle'),
  				'success-halo': token('--status-success-halo'),
  				'success-surface': token('--status-success-surface'),
  				'info-halo': token('--status-info-halo'),
  				'info-surface': token('--status-info-surface'),
  				'danger-halo': token('--status-danger-halo'),
  				'danger-surface': token('--status-danger-surface'),
  				'warning-halo': token('--status-warning-halo'),
  				'warning-surface': token('--status-warning-surface'),
  			},
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
