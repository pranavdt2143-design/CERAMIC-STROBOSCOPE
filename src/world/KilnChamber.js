/**
 * Creates the connected kiln chambers with rich environment data:
 * walls, floor tile themes, pottery props, light sources, collision areas,
 * and interactive stations.
 */
export function createKilnChambers(width, height) {
  const wall = 52;

  return {
    tutorial: {
      id: 'tutorial',
      name: 'Kiln Entry Chamber (Tutorial)',
      floorBase: '#27221d',
      floorAlt: '#302923',
      mortarColor: '#191511',
      wallTop: '#524438',
      wallFace: '#3b3027',
      wallEdge: '#6e5c4c',
      spawn: { x: 180, y: height / 2 },

      walls: [
        { x: 0, y: 0, w: width, h: wall },
        { x: 0, y: height - wall, w: width, h: wall },
        { x: 0, y: 0, w: wall, h: height },
        { x: width - wall, y: 0, w: wall, h: height },
      ],

      pottery: [
        { x: 120, y: 120, r: 20, kind: 'raw', color: '#a8927d', solid: true },
        { x: 168, y: 112, r: 15, kind: 'bowl', color: '#9a684a', solid: true },
        { x: 128, y: height - 118, r: 22, kind: 'amphora', color: '#8f4f32', solid: true },
        { x: 1080, y: 124, r: 19, kind: 'glazed', color: '#0284c7', solid: true },
        { x: 1080, y: height - 124, r: 19, kind: 'glazed', color: '#d97706', solid: true },
      ],

      lights: [
        { x: 180, y: height / 2, radius: 340, color: 'rgba(251, 191, 36, 0.22)', flicker: false },
        { x: width / 2, y: height / 2, radius: 420, color: 'rgba(254, 240, 138, 0.14)', flicker: false },
        { x: width - 90, y: height / 2, radius: 220, color: 'rgba(251, 146, 60, 0.18)', flicker: true },
      ],

      interactables: [
        {
          id: 'door_to_firing_from_tut',
          type: 'door',
          targetChamber: 'firing',
          targetSpawn: { x: 260, y: height / 2 },
          label: 'Firing Chamber Door',
          action: 'Enter Firing Chamber',
          x: width - wall - 38,
          y: height / 2 - 74,
          w: 38,
          h: 148,
          solid: false,
          color: '#1c1917',
          accent: '#fb923c',
        },
      ],
    },

    firing: {
      id: 'firing',
      name: 'Main Firing Chamber',
      floorBase: '#2b1e17',
      floorAlt: '#33231b',
      mortarColor: '#1a110d',
      wallTop: '#523b30',
      wallFace: '#3b2921',
      wallEdge: '#6e5143',
      spawn: { x: 280, y: height / 2 },

      // Solid AABB colliders (perimeter walls + masonry support pillars)
      walls: [
        { x: 0, y: 0, w: width, h: wall },
        { x: 0, y: height - wall, w: width, h: wall },
        { x: 0, y: 0, w: wall, h: height },
        { x: width - wall, y: 0, w: wall, h: height },
        // Support pillars & navigation baffles
        { x: 430, y: 196, w: 72, h: 72 },
        { x: 430, y: height - 268, w: 72, h: 72 },
        { x: 780, y: 196, w: 72, h: 72 },
        { x: 780, y: height - 268, w: 72, h: 72 },
        { x: 616, y: 148, w: 48, h: 96 },
        { x: 616, y: height - 244, w: 48, h: 96 },
      ],

      // Decorative & solid pottery props
      pottery: [
        { x: 108, y: 112, r: 22, kind: 'amphora', color: '#9a5b3c', solid: true },
        { x: 158, y: 102, r: 16, kind: 'bowl', color: '#b47451', solid: true },
        { x: 116, y: height - 118, r: 24, kind: 'amphora', color: '#7c432b', solid: true },
        { x: 170, y: height - 104, r: 15, kind: 'raw', color: '#a8927d', solid: true },
        { x: 350, y: 106, r: 18, kind: 'raw', color: '#b5a18d', solid: true },
        { x: 392, y: 106, r: 14, kind: 'bowl', color: '#9a684a', solid: true },
        { x: 960, y: height - 118, r: 22, kind: 'glazed', color: '#2b6cb0', solid: true },
        { x: 1012, y: height - 108, r: 16, kind: 'glazed', color: '#c05621', solid: true },
        { x: 1110, y: 120, r: 20, kind: 'amphora', color: '#8f4f32', solid: true },
        { x: 1158, y: 138, r: 13, kind: 'raw', color: '#a8927d', solid: false },
      ],

      // Dynamic light sources
      lights: [
        { x: 160, y: height / 2, radius: 420, color: 'rgba(249, 115, 22, 0.30)', flicker: true },
        { x: width / 2, y: 80, radius: 220, color: 'rgba(251, 191, 36, 0.14)', flicker: true },
        { x: 320, y: 66, radius: 180, color: 'rgba(251, 146, 60, 0.18)', flicker: true },
        { x: 980, y: 66, radius: 180, color: 'rgba(251, 146, 60, 0.16)', flicker: true },
        { x: width - 90, y: height / 2, radius: 200, color: 'rgba(251, 146, 60, 0.14)', flicker: false },
      ],

      // Interactive stations
      interactables: [
        {
          id: 'firebox',
          type: 'firebox',
          label: 'Firebox',
          action: 'Stoke Fire',
          x: 68,
          y: height / 2 - 84,
          w: 114,
          h: 168,
          solid: true,
          color: '#7c2d12',
          accent: '#f97316',
        },
        {
          id: 'draft_valve',
          type: 'valve',
          label: 'Draft Valve',
          action: 'Toggle Damper',
          x: width / 2 - 58,
          y: 66,
          w: 116,
          h: 64,
          solid: true,
          color: '#334155',
          accent: '#fbbf24',
        },
        {
          id: 'clay_rack',
          type: 'rack',
          label: 'Clay Rack',
          action: 'Load / Fire Ware',
          x: width / 2 - 96,
          y: height - 138,
          w: 192,
          h: 68,
          solid: true,
          color: '#573a2c',
          accent: '#e2e8f0',
        },
        {
          id: 'pyrometer',
          type: 'gauge',
          label: 'Pyrometer',
          action: 'Check Temp',
          x: 920,
          y: 72,
          w: 88,
          h: 58,
          solid: true,
          color: '#1e293b',
          accent: '#38bdf8',
        },
        {
          id: 'door_to_cooling',
          type: 'door',
          targetChamber: 'cooling',
          targetSpawn: { x: 140, y: height / 2 },
          label: 'Cooling Chamber Door',
          action: 'Enter Chamber',
          x: width - wall - 38,
          y: height / 2 - 74,
          w: 38,
          h: 148,
          solid: false,
          color: '#1c1917',
          accent: '#fb923c',
        },
      ],
    },

    cooling: {
      id: 'cooling',
      name: 'Annealing & Cooling Chamber',
      floorBase: '#1d242b',
      floorAlt: '#242d36',
      mortarColor: '#11161b',
      wallTop: '#414c59',
      wallFace: '#2b343e',
      wallEdge: '#5b6878',
      spawn: { x: 160, y: height / 2 },

      walls: [
        { x: 0, y: 0, w: width, h: wall },
        { x: 0, y: height - wall, w: width, h: wall },
        { x: 0, y: 0, w: wall, h: height },
        { x: width - wall, y: 0, w: wall, h: height },
        // Center cooling baffle wall
        { x: width / 2 - 28, y: height / 2 - 92, w: 56, h: 184 },
      ],

      pottery: [
        { x: 140, y: 120, r: 20, kind: 'glazed', color: '#0284c7', solid: true },
        { x: 192, y: 108, r: 15, kind: 'glazed', color: '#d97706', solid: true },
        { x: 860, y: 126, r: 22, kind: 'amphora', color: '#9a5b3c', solid: true },
        { x: 912, y: 112, r: 16, kind: 'bowl', color: '#64748b', solid: true },
        { x: 960, y: height - 118, r: 24, kind: 'glazed', color: '#0d9488', solid: true },
        { x: 1018, y: height - 108, r: 15, kind: 'raw', color: '#9ca3af', solid: true },
        { x: 1120, y: height - 134, r: 18, kind: 'bowl', color: '#b45309', solid: true },
      ],

      lights: [
        { x: width / 2, y: 90, radius: 340, color: 'rgba(125, 211, 252, 0.22)', flicker: false },
        { x: 330, y: height - 110, radius: 220, color: 'rgba(56, 189, 248, 0.16)', flicker: false },
        { x: width - 180, y: height / 2, radius: 280, color: 'rgba(245, 158, 11, 0.14)', flicker: true },
        { x: 90, y: height / 2, radius: 200, color: 'rgba(251, 146, 60, 0.16)', flicker: true },
      ],

      interactables: [
        {
          id: 'door_to_firing',
          type: 'door',
          targetChamber: 'firing',
          targetSpawn: { x: width - 140, y: height / 2 },
          label: 'Firing Chamber Door',
          action: 'Enter Chamber',
          x: wall,
          y: height / 2 - 74,
          w: 38,
          h: 148,
          solid: false,
          color: '#1c1917',
          accent: '#fb923c',
        },
        {
          id: 'vent_damper',
          type: 'vent',
          label: 'Cooling Vent',
          action: 'Release Heat',
          x: width / 2 - 64,
          y: 66,
          w: 128,
          h: 64,
          solid: true,
          color: '#334155',
          accent: '#38bdf8',
        },
        {
          id: 'ware_shelf',
          type: 'shelf',
          label: 'Finished Ware Shelf',
          action: 'Collect Fired Pots',
          x: width - 250,
          y: height / 2 - 90,
          w: 150,
          h: 180,
          solid: true,
          color: '#4b5563',
          accent: '#f59e0b',
        },
        {
          id: 'water_basin',
          type: 'basin',
          label: 'Quench Basin',
          action: 'Splash Water',
          x: 260,
          y: height - 150,
          w: 144,
          h: 76,
          solid: true,
          color: '#0c4a6e',
          accent: '#7dd3fc',
        },
      ],
    },
  };
}
