/*
* Attach files JS
* A single solution for pasting files, drag-and-drop, and file selection.
* (last update: 2026-03-20)
* By Marc Robledo https://www.marcrobledo.com
* Documentation and sourcecode: https://www.marcrobledo.com/attach-files-js
*
* License:
*
* MIT License
* 
* Copyright (c) 2014-2026 Marc Robledo
* 
* Permission is hereby granted, free of charge, to any person obtaining a copy
* of this software and associated documentation files (the "Software"), to deal
* in the Software without restriction, including without limitation the rights
* to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
* copies of the Software, and to permit persons to whom the Software is
* furnished to do so, subject to the following conditions:
* 
* The above copyright notice and this permission notice shall be included in all
* copies or substantial portions of the Software.
* 
* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
* IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
* FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
* AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
* LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
* OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
* SOFTWARE.
*/


const _parseFileList = function (fileList) {
	return Array.from(fileList).filter((file) => file instanceof File).map((file) => {
		let isRead = false;
		let isReading = false;
		return {
			name: file.name,
			type: file.type,
			size: file.size,
			file: file,
			isRead: function () {
				return isRead;
			},
			isImage: function () {
				return /^image\//.test(file.type);
			},
			isText: function () {
				return /^text\//.test(file.type);
			},
			readAsArrayBuffer: function (callback) {
				if (isReading)
					throw new Error('file is being read already, wait until it finishes before reading it again');
				else if (isRead)
					console.warn('file has been read already', this);

				const fileReader = new FileReader();
				fileReader.onload = function () {
					isRead = true;
					isReading = false;
					callback(fileReader.result, file);
				};
				isReading = true;
				fileReader.readAsArrayBuffer(file);
			},
			readAsText: function (callback) {
				if (isReading)
					throw new Error('file is being read already, wait until it finishes before reading it again');
				else if (!this.isText())
					throw new TypeError('readAsText can only be used with text files');
				else if (isRead)
					console.warn('file has been read already', this);

				const fileReader = new FileReader();
				fileReader.onload = function () {
					isRead = true;
					isReading = false;
					callback(fileReader.result, file);
				};
				isReading = true;
				fileReader.readAsText(file);
			},
			readAsImage: function (callback) {
				if (isReading)
					throw new Error('file is being read already, wait until it finishes before reading it again');
				else if (!this.isImage())
					throw new TypeError('readAsImage can only be used with image files');
				else if (isRead)
					console.warn('file has been read already', this);

				const fileReader = new FileReader();
				fileReader.onload = function () {
					const img = new Image();
					img.onload = function () {
						isRead = true;
						isReading = false;
						callback(img, file);
					};
					img.src = fileReader.result;
				};
				isReading = true;
				fileReader.readAsDataURL(file);
			}
		};
	});
}



const onPaste = (function () {
	let _pasteCallbackText;
	let _pasteCallbackFiles;

	return {
		text: function (callback) {
			if (!callback) {
				const returnValue = _pasteCallbackText;
				if (_pasteCallbackText) {
					document.body.removeEventListener('paste', _pasteCallbackText);
					_pasteCallbackText = null;
				}
				return returnValue;

			} else if (typeof callback !== 'function') {
				throw new TypeError('onPaste: no callback function provided');
			}

			if (_pasteCallbackText)
				document.body.removeEventListener('paste', _pasteCallbackText);

			_pasteCallbackText = function (evt) {
				const clipboardData = evt.clipboardData;
				const dataText = clipboardData.getData('text');
				if (dataText) {
					callback(dataText, 'paste', evt.target);
				}
			};

			document.body.addEventListener('paste', _pasteCallbackText);

			return _pasteCallbackText;
		},

		files: function (callback) {
			if (!callback) {
				const returnValue = _pasteCallbackFiles;
				if (_pasteCallbackFiles) {
					document.body.removeEventListener('paste', _pasteCallbackFiles);
					_pasteCallbackFiles = null;
				}
				return returnValue;

			} else if (typeof callback !== 'function') {
				throw new TypeError('onPaste: no callback function provided');
			}

			if (_pasteCallbackFiles)
				document.body.removeEventListener('paste', _pasteCallbackFiles);

			_pasteCallbackFiles = function (evt) {
				const clipboardData = evt.clipboardData;
				if (clipboardData.files && clipboardData.files.length) {
					const filesObject = _parseFileList(clipboardData.files);
					callback(filesObject, 'paste', evt.target);
				}
			};

			document.body.addEventListener('paste', _pasteCallbackFiles);

			return _pasteCallbackFiles;
		},
	}
}());



const onDrop = (function () {
	let _dropCallbackText;
	let _dropCallbackFiles;

	let dragBubbleCount = 0;

	let eventsEnabled = false;

	const _isDraggingText = function (evt) {
		if (evt.dataTransfer.types)
			for (var i = 0; i < evt.dataTransfer.types.length; i++)
				if (/^text\//.test(evt.dataTransfer.types[i]))
					return evt.dataTransfer.getData('text/plain');

		return false;
	}
	const _isDraggingFiles = function (evt) {
		if (evt.dataTransfer.types)
			for (var i = 0; i < evt.dataTransfer.types.length; i++)
				if (evt.dataTransfer.types[i] === 'Files')
					return evt.dataTransfer.files;

		return false;
	}

	const _evtDragEnter = function (evt) {
		dragBubbleCount++;
		if (dragBubbleCount === 1) {
			//console.log('dragenter');
			if (_isDraggingText(evt))
				document.body.classList.add('dragging-text');
			if (_isDraggingFiles(evt))
				document.body.classList.add('dragging-files');
		}
	}
	const _evtDragLeave = function (evt) {
		dragBubbleCount--;
		if (dragBubbleCount === 0) {
			//console.log('dragleave');
			document.body.classList.remove('dragging-text');
			document.body.classList.remove('dragging-files');
		}
	};
	const _evtDragOver = function (evt) {
		//evt.stopPropagation(); //not needed?
		evt.preventDefault(); //otherwise dropping files may not work
		//console.log('dragover');
	};
	const _evtDrop = function (evt) {
		//console.log('drop');
		dragBubbleCount = 0;
		document.body.classList.remove('dragging-text');
		document.body.classList.remove('dragging-files');

		if (_dropCallbackText) {
			const droppedText = _isDraggingText(evt);
			if (droppedText) {
				_dropCallbackText(droppedText, 'drop', evt.target);
			}
		}
		if (_dropCallbackFiles) {
			const droppedFiles = _isDraggingFiles(evt);
			if (droppedFiles) {
				const filesObject = _parseFileList(droppedFiles);
				if (filesObject.length) {
					_dropCallbackFiles(filesObject, 'drop', evt.target);
				}
			}
		}

		evt.stopPropagation();
		evt.preventDefault();
		return false;
	};
	const _enableEvents = function () {
		if (eventsEnabled)
			return;

		document.addEventListener('dragenter', _evtDragEnter);
		document.addEventListener('dragleave', _evtDragLeave);
		document.addEventListener('dragover', _evtDragOver);
		document.body.addEventListener('drop', _evtDrop);
		dragBubbleCount = 0;

		eventsEnabled = true;
	};
	const _disableEvents = function () {
		if (!eventsEnabled)
			return;

		document.removeEventListener('dragenter', _evtDragEnter);
		document.removeEventListener('dragleave', _evtDragLeave);
		document.removeEventListener('dragover', _evtDragOver);
		document.body.removeEventListener('drop', _evtDrop);

		eventsEnabled = false;
	}


	return {
		text: function (callback) {
			if (!callback) {
				const returnValue = _dropCallbackText;
				_dropCallbackText = null;
				if (!_dropCallbackText && !_dropCallbackFiles)
					_disableEvents();
				return returnValue;

			} else if (typeof callback !== 'function') {
				throw new TypeError('onDrop: no callback function provided');
			}

			_dropCallbackText = callback;

			_enableEvents();

			return _dropCallbackText;
		},

		files: function (callback) {
			if (!callback) {
				const returnValue = _dropCallbackFiles;
				_dropCallbackFiles = null;
				if (!_dropCallbackText && !_dropCallbackFiles)
					_disableEvents();
				return returnValue;

			} else if (typeof callback !== 'function') {
				throw new TypeError('onDrop: no callback function provided');
			}

			_dropCallbackFiles = callback;

			_enableEvents();

			return _dropCallbackFiles;
		}
	}

})();



const filePicker = (function () {

	const _buildInput = function (callback, accept, multiple) {
		const input = document.createElement('input');
		input.type = 'file';
		input.style.display = 'none';
		if (accept)
			input.setAttribute('accept', accept);
		if (!!multiple)
			input.setAttribute('multiple', 'multiple');

		input.addEventListener('change', function (evt) {
			if (this.files) {
				const filesObject = _parseFileList(this.files);

				if (filesObject.length) {
					callback(filesObject, 'picker', evt.target);
				}
			}
		});

		return {
			pick: function () {
				document.body.appendChild(input);
				input.click();
				document.body.removeChild(input);
			},
			getInput: function () {
				return input;
			},
			setMultiple: function (multiple) {
				if (!!multiple)
					input.setAttribute('multiple', 'multiple');
				else
					input.removeAttribute('multiple');
			},
			setAccept: function (accept) {
				if (typeof accept === 'string')
					input.setAttribute('accept', accept);
				else
					input.removeAttribute('accept');
				return accept;
			}
		};
	}

	const _parseAccept = function (accept) {
		if (typeof accept === 'string') {
			accept = accept.trim();
			if (/^images?$/.test(accept)) {
				return 'image/*';
			} else if (/^texts?$/.test(accept)) {
				return 'text/*';
			} else if (accept === 'media') {
				return 'image/*,video/*,audio/*';
			} else if (accept.length && !/^(all|any|\.?\*)$/i.test(accept)) {
				return accept;
			}
		}
		return null;
	};

	return {
		files: function (callback, accept, multiple) {
			if (accept === true || accept === 'multiple') {
				accept = null;
				multiple = true;
			}
			return _buildInput(callback, _parseAccept(accept), !!multiple);
		},

		images: function (callback, multiple) {
			return _buildInput(callback, 'image/*', !!multiple);
		},
		texts: function (callback, multiple) {
			return _buildInput(callback, 'text/*', !!multiple);
		}
	}
}());
