import { app, BrowserWindow, nativeTheme } from 'electron'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
import { closeDatabase } from './database/database'
import { registerIpc, type MainServices } from './ipc/register-ipc'
import { resolveUserDataPath } from './user-data-path'

app.setName('QueQiao SSH')
const userDataPath = process.env.QUEQIAO_SMOKE_TEST === '1' && process.env.QUEQIAO_SMOKE_DATA_DIR
  ? process.env.QUEQIAO_SMOKE_DATA_DIR
  : resolveUserDataPath(app.getPath('appData'))
mkdirSync(userDataPath, { recursive: true })
app.setPath('userData', userDataPath)

let mainWindow:BrowserWindow|null=null
let services:MainServices|undefined
const currentDirectory = fileURLToPath(new URL('.', import.meta.url))

function createWindow():void{
  mainWindow=new BrowserWindow({width:1440,height:900,minWidth:1000,minHeight:650,show:false,backgroundColor:nativeTheme.shouldUseDarkColors?'#101318':'#f4f6f8',webPreferences:{preload:join(currentDirectory,'../preload/index.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}})
  mainWindow.once('ready-to-show',()=>{if(process.env.QUEQIAO_SMOKE_TEST!=='1')mainWindow?.show()})
  if(process.env.QUEQIAO_SMOKE_TEST==='1')mainWindow.webContents.once('did-finish-load',()=>{
    setTimeout(()=>{
      void mainWindow?.webContents.executeJavaScript("window.queqiao.connections.list().then(items => ({ title: document.title, connections: Array.isArray(items), root: Boolean(document.querySelector('.app-shell')) }))")
        .then((result:{title:string;connections:boolean;root:boolean})=>{
          if(result.title!=='QueQiao SSH'||!result.connections||!result.root)throw new Error('Smoke verification failed')
          console.log('QUEQIAO_SMOKE_OK',JSON.stringify(result));app.quit()
        }).catch(()=>{console.error('QUEQIAO_SMOKE_FAILED');closeDatabase();app.exit(1)})
    },500)
  })
  mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  if(process.env.ELECTRON_RENDERER_URL)void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);else void mainWindow.loadFile(join(currentDirectory,'../renderer/index.html'))
  mainWindow.on('closed',()=>{mainWindow=null})
}

app.whenReady().then(()=>{services=registerIpc(()=>mainWindow);createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()})})
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})
app.on('before-quit',()=>{services?.monitor.stopAll();services?.tunnels.stopAll();services?.ssh.disconnectAll();closeDatabase()})
