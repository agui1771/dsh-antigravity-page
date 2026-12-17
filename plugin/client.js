window.__ModuleLoader__.load({
  id: '@dsh-local/view-e670881e-e909-4cff-bfb9-aa11eb552317',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'antigravityView';
    const PANEL_ID = 'antigravity-page';
    const ANTIGRAVITY_URL = 'http://127.0.0.1:4401/?t=__AGY_TOKEN__';

    const en = {
      title: 'Antigravity',
      refresh: 'Refresh',
      frameTitle: 'Antigravity',
    };
    const zh = {
      title: 'Antigravity',
      refresh: '刷新',
      frameTitle: 'Antigravity',
    };

    function AntigravityIcon({ size }) {
      return h(
        'svg',
        {
          width: size ?? 18,
          height: size ?? 18,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          'aria-hidden': true,
          style: { display: 'block' },
        },
        h('circle', { cx: 12, cy: 12, r: 8.2 }),
        h('path', { d: 'M12 5.8c2.8 2.1 4.2 4.6 4.2 7.4 0 2.1-.8 3.7-2.3 5.1' }),
        h('path', { d: 'M12 18.2c-2.8-2.1-4.2-4.6-4.2-7.4 0-2.1.8-3.7 2.3-5.1' }),
        h('circle', { cx: 12, cy: 12, r: 1.4, fill: 'currentColor', stroke: 'none' }),
      );
    }

    function RefreshGlyph({ size }) {
      return h(
        'svg',
        {
          width: size ?? 14,
          height: size ?? 14,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
          style: { display: 'block' },
        },
        h('path', { d: 'M20 11a8 8 0 1 0-2.3 5.4' }),
        h('path', { d: 'M20 4v7h-7' }),
      );
    }

    function AntigravityPage({ t }) {
      const [reloadKey, setReloadKey] = React.useState(0);
      return h(
        'div',
        {
          style: {
            position: 'relative',
            width: '100%',
            height: '100%',
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
            background: 'var(--dsw-alias-bg-base)',
            color: 'var(--dsw-alias-label-primary)',
          },
        },
        h('iframe', {
          key: reloadKey,
          src: ANTIGRAVITY_URL,
          title: t('frameTitle'),
          allow: 'clipboard-read; clipboard-write; fullscreen',
          style: {
            position: 'absolute',
            inset: 0,
            display: 'block',
            width: '100%',
            height: '100%',
            border: 0,
            background: 'var(--dsw-alias-bg-base)',
          },
        }),
        h(
          'button',
          {
            type: 'button',
            onClick: () => setReloadKey((value) => value + 1),
            'aria-label': t('refresh'),
            title: t('refresh'),
            style: {
              position: 'absolute',
              top: '8px',
              right: '8px',
              zIndex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 10px',
              borderRadius: '999px',
              border: '1px solid var(--dsw-alias-border-l2)',
              background: 'var(--dsw-alias-bg-overlay)',
              color: 'var(--dsw-alias-label-primary)',
              font: 'inherit',
              fontSize: '12px',
              lineHeight: '16px',
              cursor: 'pointer',
            },
          },
          h(RefreshGlyph, { size: 14 }),
          h('span', null, t('refresh')),
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'antigravity-view: dictionaries');
        const t = ctx.locale.bind(NS);

        ctx.effect(
          () => () => {
            if (ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) {
              ctx.layout.selectPanel(null);
            }
          },
          'antigravity-view: leave owned panel',
        );

        ctx.slots.inject('main', () =>
          ctx.slots.register(
            { name: 'main', key: PANEL_ID, locale: NS },
            AntigravityPage,
          ),
        );

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 40,
              locale: NS,
              label: () => t('title'),
            },
            AntigravityIcon,
          ),
        );
      },
    };
  },
});
