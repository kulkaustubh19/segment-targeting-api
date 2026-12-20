import "server-only";
import { InputError } from "./guards";
// Read JPEG SOF dimensions without decoding the image or loading native libraries.
export function assertFrameDimensions(bytes:Buffer) {
 let offset=2;
 while(offset+3<bytes.length) {
  if(bytes[offset]!==0xff)throw new InputError("Invalid JPEG frame.");
  while(bytes[offset]===0xff)offset++;
  const marker=bytes[offset++];if(marker===0xd9||marker===0xda)break;
  if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
  if(offset+2>bytes.length)break;const length=bytes.readUInt16BE(offset);
  if(length<2||offset+length>bytes.length)throw new InputError("Invalid JPEG frame.");
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
   if(length<8)break;const height=bytes.readUInt16BE(offset+3),width=bytes.readUInt16BE(offset+5);
   if(!width||!height||width>512||height>512)throw new InputError("Frames must be at most 512 px.");return;
  }
  offset+=length;
 }
 throw new InputError("Could not read JPEG frame dimensions.");
}
