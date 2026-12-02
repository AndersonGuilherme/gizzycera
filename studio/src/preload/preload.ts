import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { RENDER_PROGRESS_EVENT, type ChannelName, type RequestOf, type ResponseOf, type Result } from '../shared/contract.ts';
import type { GizzyApi } from '../shared/GizzyApi.ts';
import { PROJECT_LAUNCHED_EVENT, SCRIPT_PROGRESS_EVENT } from '../shared/projects.ts';
import { SETUP_PROGRESS_EVENT } from '../shared/setup.ts';
import { mediaBridge } from './mediaBridge.ts';

// Only invokes the named channels; the main process validates every payload with zod before using it.
const call = <Name extends ChannelName>(name: Name, request: RequestOf<Name>) => ipcRenderer.invoke(name, request) as Promise<Result<ResponseOf<Name>>>;

// A listener of one pushed event; the returned function stops listening.
function listen<Payload>(event: string) {
  return (listener: (payload: Payload) => void): (() => void) => {
    const relay = (_event: IpcRendererEvent, payload: Payload) => listener(payload);
    ipcRenderer.on(event, relay);
    return () => ipcRenderer.removeListener(event, relay);
  };
}

const gizzy: GizzyApi = {
  ...mediaBridge(call, listen),
  projects: {
    pick: () => call('projects.pick', {}),
    launched: () => call('projects.launched', {}),
    onLaunched: listen<void>(PROJECT_LAUNCHED_EVENT),
    list: () => call('projects.list', {}),
    create: (idea) => call('projects.create', { idea }),
    duplicate: (folder) => call('projects.duplicate', { folder }),
    trash: (folder) => call('projects.trash', { folder }),
    forget: (folder) => call('projects.forget', { folder }),
  },
  ideas: {
    presets: () => call('ideas.presets', {}),
    portraits: () => call('ideas.portraits', {}),
  },
  script: {
    estimate: (idea) => call('script.estimate', { idea }),
    generate: (idea) => call('script.generate', { idea }),
    cancel: () => call('script.cancel', {}),
    onProgress: listen(SCRIPT_PROGRESS_EVENT),
    read: (folder) => call('script.read', { folder }),
    save: (folder, script) => call('script.save', { folder, script }),
    check: (folder) => call('script.check', { folder }),
    vocabulary: () => call('script.vocabulary', {}),
    checkScene: (scene) => call('script.checkScene', { scene }),
  },
  scriptAi: {
    estimate: (request) => call('scriptAi.estimate', request),
    run: (request) => call('scriptAi.run', request),
    cancel: () => call('scriptAi.cancel', {}),
  },
  drafts: {
    list: () => call('drafts.list', {}),
    open: (folder) => call('drafts.open', { folder }),
    trash: (folder) => call('drafts.trash', { folder }),
  },
  video: {
    render: (folder, aspect, cut) => call('video.render', cut ? { folder, aspect, cut } : { folder, aspect }),
    cancel: (folder) => call('video.cancel', { folder }),
    status: () => call('video.status', {}),
    onProgress: listen(RENDER_PROGRESS_EVENT),
    preview: (folder, aspect) => call('video.preview', { folder, ...(aspect ? { aspect } : {}) }),
    setMotion: (folder, motion) => call('video.setMotion', { folder, motion }),
    setAudience: (folder, audience) => call('video.setAudience', audience === undefined ? { folder } : { folder, audience }),
    setPacing: (folder, pacing) => call('video.setPacing', pacing === undefined ? { folder } : { folder, pacing }),
    setMusic: (folder, music) => call('video.setMusic', music === undefined ? { folder } : { folder, music }),
    openFolder: (folder) => call('video.openFolder', { folder }),
    copyCaptions: (folder, aspect) => call('video.copyCaptions', { folder, aspect }),
    exportCaptions: (folder, aspect) => call('video.exportCaptions', { folder, aspect }),
  },
  series: {
    list: () => call('series.list', {}),
    save: (series, id) => call('series.save', id === undefined ? { series } : { id, series }),
  },
  episode: {
    read: (folder) => call('episode.read', { folder }),
    publish: (folder, part) => call('episode.publish', { folder, part }),
    save: (folder, episode) => call('episode.save', { folder, episode }),
  },
  music: {
    catalog: (folder) => call('music.catalog', { folder }),
    importFile: (folder) => call('music.importFile', { folder }),
  },
  keys: {
    set: (provider, key) => call('keys.set', { provider, key }),
    remove: (provider) => call('keys.remove', { provider }),
    status: () => call('keys.status', {}),
    test: (provider) => call('keys.test', { provider }),
  },
  settings: {
    get: () => call('settings.get', {}),
    update: (patch) => call('settings.update', patch),
    projectsFolder: (source) => call('settings.projectsFolder', { source }),
    modelsFolder: (source) => call('settings.modelsFolder', { source }),
    finish: () => call('settings.finish', {}),
    tourSeen: (tour) => call('settings.tourSeen', { tour }),
    resetTours: () => call('settings.resetTours', {}),
    setupStep: (step) => call('settings.setupStep', { step }),
  },
  app: {
    version: () => call('app.version', {}),
    update: () => call('app.update', {}),
    openUpdate: () => call('app.openUpdate', {}),
    openKeyPage: (provider) => call('app.openKeyPage', { provider }),
  },
  setup: {
    gpu: () => call('gpu.status', {}),
    models: () => call('models.status', {}),
    run: (task) => call('setup.run', { task }),
    stop: (task) => call('setup.stop', { task }),
    onProgress: listen(SETUP_PROGRESS_EVENT),
  },
};

contextBridge.exposeInMainWorld('gizzy', gizzy);
