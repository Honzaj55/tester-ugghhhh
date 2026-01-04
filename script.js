// Wait for DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {
    // CIEDE2000 Implementation
    function rgbToXyz(r, g, b) {
        r = r / 255;
        g = g / 255;
        b = b / 255;

        r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
        g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
        b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

        const x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
        const y = r * 0.2126729 + g * 0.7151522 + b * 0.0721750;
        const z = r * 0.0193339 + g * 0.1191920 + b * 0.9503041;

        return { x: x * 100, y: y * 100, z: z * 100 };
    }

    function xyzToLab(x, y, z) {
        const refX = 95.047;
        const refY = 100.000;
        const refZ = 108.883;

        x = x / refX;
        y = y / refY;
        z = z / refZ;

        const f = (t) => t > 0.008856 ? Math.pow(t, 1/3) : (7.787 * t + 16/116);

        x = f(x);
        y = f(y);
        z = f(z);

        const l = (116 * y) - 16;
        const a = 500 * (x - y);
        const b = 200 * (y - z);

        return { l, a, b };
    }

    function ciede2000(lab1, lab2) {
        const deg2rad = (deg) => deg * (Math.PI / 180);

        const c1 = Math.sqrt(lab1.a * lab1.a + lab1.b * lab1.b);
        const c2 = Math.sqrt(lab2.a * lab2.a + lab2.b * lab2.b);
        const cAvg = (c1 + c2) / 2;

        const g = 0.5 * (1 - Math.sqrt(Math.pow(cAvg, 7) / (Math.pow(cAvg, 7) + Math.pow(25, 7))));

        const a1Prime = lab1.a * (1 + g);
        const a2Prime = lab2.a * (1 + g);

        const c1Prime = Math.sqrt(a1Prime * a1Prime + lab1.b * lab1.b);
        const c2Prime = Math.sqrt(a2Prime * a2Prime + lab2.b * lab2.b);

        const h1Prime = (Math.atan2(lab1.b, a1Prime) * 180 / Math.PI + 360) % 360;
        const h2Prime = (Math.atan2(lab2.b, a2Prime) * 180 / Math.PI + 360) % 360;

        const deltaLPrime = lab2.l - lab1.l;
        const deltaCPrime = c2Prime - c1Prime;

        let deltaHPrime;
        if (c1Prime * c2Prime === 0) {
            deltaHPrime = 0;
        } else if (Math.abs(h2Prime - h1Prime) <= 180) {
            deltaHPrime = h2Prime - h1Prime;
        } else if (h2Prime - h1Prime > 180) {
            deltaHPrime = h2Prime - h1Prime - 360;
        } else {
            deltaHPrime = h2Prime - h1Prime + 360;
        }

        const deltaHPrimeValue = 2 * Math.sqrt(c1Prime * c2Prime) * Math.sin(deg2rad(deltaHPrime / 2));

        const lAvgPrime = (lab1.l + lab2.l) / 2;
        const cAvgPrime = (c1Prime + c2Prime) / 2;

        let hAvgPrime;
        if (c1Prime * c2Prime === 0) {
            hAvgPrime = h1Prime + h2Prime;
        } else if (Math.abs(h1Prime - h2Prime) <= 180) {
            hAvgPrime = (h1Prime + h2Prime) / 2;
        } else if (h1Prime + h2Prime < 360) {
            hAvgPrime = (h1Prime + h2Prime + 360) / 2;
        } else {
            hAvgPrime = (h1Prime + h2Prime - 360) / 2;
        }

        const t = 1 - 0.17 * Math.cos(deg2rad(hAvgPrime - 30)) +
                    0.24 * Math.cos(deg2rad(2 * hAvgPrime)) +
                    0.32 * Math.cos(deg2rad(3 * hAvgPrime + 6)) -
                    0.20 * Math.cos(deg2rad(4 * hAvgPrime - 63));

        const deltaTheta = 30 * Math.exp(-Math.pow((hAvgPrime - 275) / 25, 2));

        const rC = 2 * Math.sqrt(Math.pow(cAvgPrime, 7) / (Math.pow(cAvgPrime, 7) + Math.pow(25, 7)));

        const sL = 1 + (0.015 * Math.pow(lAvgPrime - 50, 2)) / Math.sqrt(20 + Math.pow(lAvgPrime - 50, 2));
        const sC = 1 + 0.045 * cAvgPrime;
        const sH = 1 + 0.015 * cAvgPrime * t;

        const rT = -Math.sin(deg2rad(2 * deltaTheta)) * rC;

        const kL = 1, kC = 1, kH = 1;

        const deltaE = Math.sqrt(
            Math.pow(deltaLPrime / (kL * sL), 2) +
            Math.pow(deltaCPrime / (kC * sC), 2) +
            Math.pow(deltaHPrimeValue / (kH * sH), 2) +
            rT * (deltaCPrime / (kC * sC)) * (deltaHPrimeValue / (kH * sH))
        );

        return deltaE;
    }

    function hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    function calculateDeltaE(hex1, hex2) {
        const rgb1 = hexToRgb(hex1);
        const rgb2 = hexToRgb(hex2);

        const xyz1 = rgbToXyz(rgb1.r, rgb1.g, rgb1.b);
        const xyz2 = rgbToXyz(rgb2.r, rgb2.g, rgb2.b);

        const lab1 = xyzToLab(xyz1.x, xyz1.y, xyz1.z);
        const lab2 = xyzToLab(xyz2.x, xyz2.y, xyz2.z);

        return ciede2000(lab1, lab2);
    }

    function calculateSimilarity(deltaE, maxDelta, minDelta, curve) {
        if (deltaE <= minDelta) return 100;
        if (deltaE >= maxDelta) return 0;

        const normalized = (deltaE - minDelta) / (maxDelta - minDelta);
        const similarity = 100 * Math.pow(1 - normalized, curve);
        
        return Math.max(0, Math.min(100, similarity));
    }

    // UI Elements
    const colorPicker1 = document.getElementById('colorPicker1');
    const colorPicker2 = document.getElementById('colorPicker2');
    const colorDisplay1 = document.getElementById('colorDisplay1');
    const colorDisplay2 = document.getElementById('colorDisplay2');
    const hexCode1 = document.getElementById('hexCode1');
    const hexCode2 = document.getElementById('hexCode2');
    const similarityPercent = document.getElementById('similarityPercent');
    const deltaEDisplay = document.getElementById('deltaE');
    const maxDeltaSlider = document.getElementById('maxDelta');
    const minDeltaSlider = document.getElementById('minDelta');
    const curveSlider = document.getElementById('curve');
    const maxDeltaValue = document.getElementById('maxDeltaValue');
    const minDeltaValue = document.getElementById('minDeltaValue');
    const curveValue = document.getElementById('curveValue');

    function updateColors() {
        const color1 = colorPicker1.value;
        const color2 = colorPicker2.value;

        colorDisplay1.style.backgroundColor = color1;
        colorDisplay2.style.backgroundColor = color2;
        hexCode1.textContent = color1.toUpperCase();
        hexCode2.textContent = color2.toUpperCase();

        const deltaE = calculateDeltaE(color1, color2);
        const maxDelta = parseFloat(maxDeltaSlider.value);
        const minDelta = parseFloat(minDeltaSlider.value);
        const curve = parseFloat(curveSlider.value);

        const similarity = calculateSimilarity(deltaE, maxDelta, minDelta, curve);

        deltaEDisplay.textContent = deltaE.toFixed(2);
        similarityPercent.textContent = similarity.toFixed(1) + '%';
    }

    // Randomize button
    const randomizeBtn = document.getElementById('randomizeBtn');
    
    function randomHexColor() {
        const letters = '0123456789ABCDEF';
        let color = '#';
        for (let i = 0; i < 6; i++) {
            color += letters[Math.floor(Math.random() * 16)];
        }
        return color;
    }
    
    randomizeBtn.addEventListener('click', function() {
        colorPicker1.value = randomHexColor();
        colorPicker2.value = randomHexColor();
        updateColors();
    });
    function updateSliderValues() {
        maxDeltaValue.textContent = maxDeltaSlider.value;
        minDeltaValue.textContent = minDeltaSlider.value;
        curveValue.textContent = curveSlider.value;
        updateColors();
    }

    colorPicker1.addEventListener('input', updateColors);
    colorPicker2.addEventListener('input', updateColors);
    maxDeltaSlider.addEventListener('input', updateSliderValues);
    minDeltaSlider.addEventListener('input', updateSliderValues);
    curveSlider.addEventListener('input', updateSliderValues);

    // Initial update
    updateColors();
});