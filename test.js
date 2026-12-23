import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer, request} from 'node:http'
import {once} from 'node:events'
import {sameLan,makeListener,Config,accepts} from './index.js'

test('port configuration is bounded and configurable', () => {
  for (const port of [1024,6469,9876,65535]) assert.equal(Config({port}).get().port,port)
  for (const port of [0,1023,65536,1.5,NaN]) assert.throws(()=>Config({port}))
  assert.equal(Config({}).get().port,6469)
})

test('admission uses the configured port and rejects ambiguous targets', () => {
  const req = {url:'/',headers:{host:'192.168.3.10:9876'},headersDistinct:{host:['192.168.3.10:9876']}}
  assert.equal(accepts(req,'192.168.3.10:9876'),true)
  assert.equal(accepts(req,'192.168.3.10:6469'),false)
  for (const url of ['//other.invalid/','/\\other.invalid/','http://other.invalid/'])
    assert.equal(accepts({...req,url},req.headers.host),false)
  assert.equal(accepts({...req,headersDistinct:{host:[req.headers.host,req.headers.host]}},req.headers.host),false)
})

test('home subnet only', () => {
  for (const ip of ['192.168.4.10','127.0.0.1','::1','192.168.3.255','192.168.3.0',undefined])
    assert.equal(sameLan(ip,'192.168.3.10'),false)
  assert.ok(sameLan('192.168.3.41','192.168.3.10'))
})

test('native HTTP and upgrade admission; reject foreign origins', async t => {
  const native=createServer((req,res)=>res.writeHead(401).end())
  native.on('upgrade',(req,s)=>s.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'))
  native.listen(0,'127.0.0.1'); await once(native,'listening')
  t.after(()=>native.close())
  const {server,stop}=makeListener(native,'127.0.0.1',6469)
  server.listen(0,'127.0.0.1'); await once(server,'listening'); t.after(stop)
  function check(headers) {
    return new Promise((resolve,reject)=>{
      const req=request({host:'127.0.0.1',port:server.address().port,agent:false,headers:{host:'127.0.0.1:6469',...headers}},res=>{res.resume();resolve(res.statusCode)})
      req.on('error',reject);req.end()
    })
  }
  assert.equal(await check({}),401)
  assert.equal(await check({Connection:'Upgrade',Upgrade:'websocket'}),401)
  for(const bad of [{host:'localhost'},{origin:'https://other.invalid'},{'sec-fetch-site':'cross-site'},{'x-forwarded-host':'localhost'}]) assert.equal(await check(bad),403)
  stop(); assert.equal(server.listening,false)
})
