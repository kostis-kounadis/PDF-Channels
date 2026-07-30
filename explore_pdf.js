import * as fs from 'fs';
const buffer = fs.readFileSync('/Users/kkounadi/Desktop/Untitled-1.pdf');
const pdfString = buffer.toString('latin1');
const matches = pdfString.match(/\[\s*\/(Separation|DeviceN)[\s\S]{1,100}?\]/g);
console.log("Matches:", matches);
