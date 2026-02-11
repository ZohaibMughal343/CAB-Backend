const fs = require('fs'); // 1. sync
setImmediate(() => console.log('SetImmediate')); // 2. schedules Check phase callback
setTimeout(() => console.log('Time expired'), 0); // 3. schedules Timer phase callback (0ms)
Promise.resolve('Promise').then(console.log); // 4. schedules microtask (Promise queue)
fs.readFile('./file.txt', 'utf8', () => {
  // 5. starts async I/O; callback queued later
  console.log('File Reading CB');
});
Promise.resolve(
  process.nextTick(() => console.log('Next Tick inside Promise')) // 6. calls nextTick *immediately* (sync), schedules nextTick callback
).then(); // 7. schedules microtask (Promise queue) – but resolved value is undefined
process.nextTick(() => { // 8. schedules nextTick callback
  process.nextTick(() => console.log('Inner Next Tick')); // 0. schedules new nextTick
  Promise.resolve(' Iner Promise').then(console.log); // 1. schedules new Promise microtask
  console.log('Next Tick'); // 2. sync console.log
});
console.log('last Line'); // 9. sync console.log

// Ya sara code outer loop ka first phase sa phla inner loop ka cycle ka undar execute hoa ha means all [nextTicks, Promises]. After that timer phase ma setTimeout callback execute hoa ha, phir poll phase ma async I/O callback execute hoa ha, phir Check phase ma setImmediate callback execute hoa ha.