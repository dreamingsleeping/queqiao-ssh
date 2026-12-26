import { app, safeStorage } from 'electron'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface SecretStore { saveSecret(key:string,value:string):Promise<void>; getSecret(key:string):Promise<string|null>; deleteSecret(key:string):Promise<void>; updateSecret(key:string,value:string):Promise<void>; clear():Promise<void> }

export class SafeStorageSecretStore implements SecretStore {
  private file = join(app.getPath('userData'), 'secrets.json')
  private async read():Promise<Record<string,string>> { try{return JSON.parse(await readFile(this.file,'utf8'))}catch{return{}} }
  private async write(data:Record<string,string>):Promise<void>{const tmp=`${this.file}.tmp`;await writeFile(tmp,JSON.stringify(data),'utf8');await rename(tmp,this.file)}
  async saveSecret(key:string,value:string):Promise<void>{if(!safeStorage.isEncryptionAvailable())throw new Error('系统安全存储当前不可用');const all=await this.read();all[key]=safeStorage.encryptString(value).toString('base64');await this.write(all)}
  async getSecret(key:string):Promise<string|null>{const value=(await this.read())[key];if(!value)return null;return safeStorage.decryptString(Buffer.from(value,'base64'))}
  async deleteSecret(key:string):Promise<void>{const all=await this.read();delete all[key];await this.write(all)}
  async updateSecret(key:string,value:string):Promise<void>{await this.saveSecret(key,value)}
  async clear():Promise<void>{await this.write({})}
}
