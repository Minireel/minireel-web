export type DmItem = {text:string;offsetMs:number;color:string};
export class Danmaku {
  constructor(layer:HTMLElement);
  config(options:{on:boolean;op:number;size:number;area:number;speed:number;density:string;dedup:boolean}):void;
  load(items:DmItem[], duration:number):void;
  setPlaying(playing:boolean):void;
  seek(seconds:number,clear:boolean):void;
  tick(seconds:number):void;
  destroy():void;
}
