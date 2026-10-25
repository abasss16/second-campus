/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Product } from '../types';

interface CurvedCarouselProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

export const CurvedCarousel: React.FC<CurvedCarouselProps> = ({
  products,
  onSelectProduct,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Take 10 featured campus products
  const carouselProducts = React.useMemo(() => {
    if (products.length >= 10) return products.slice(0, 10);
    const list = [...products];
    while (list.length < 10 && products.length > 0) {
      list.push(...products);
    }
    return list.slice(0, 10);
  }, [products]);

  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animClock: Animation | null = null;
    try {
      animClock = document.documentElement.animate([], { duration: 1e9, iterations: 1 });
    } catch (e) {
      // fallback
    }

    let lastTime = performance.now();
    let autoScrollOffset = 0;
    let userOffset = 0;
    let velocity = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartUserOffset = 0;
    let lastDragX = 0;
    let lastDragTime = 0;

    let startPointerX = 0;
    let startPointerY = 0;
    let startPointerTime = 0;
    let targetCardIndex: number | null = null;

    let reqId: number;

    // Responsive frame unit scale
    const getU = (containerWidth: number) => {
      if (containerWidth >= 1600) return Math.min((containerWidth / 1536) * 1.05, 1.22);
      if (containerWidth >= 1200) return containerWidth / 1440;
      if (containerWidth >= 800) return containerWidth / 1280;
      if (containerWidth >= 500) return containerWidth / 960;
      return Math.max(0.65, containerWidth / 540);
    };

    const render = () => {
      const now = typeof animClock?.currentTime === 'number' ? animClock.currentTime : performance.now();
      const dt = Math.min(now - lastTime, 64);
      lastTime = now;

      const containerWidth = container.clientWidth || window.innerWidth;
      const u = getU(containerWidth);
      const isMobile = containerWidth < 640;

      // Dynamic Container Height
      const containerHUnits = isMobile ? 300 : 320;
      const containerHPx = Math.round(containerHUnits * u);
      if (container.style.height !== `${containerHPx}px`) {
        container.style.height = `${containerHPx}px`;
      }

      if (!isDragging) {
        autoScrollOffset += 0.05 * dt;

        if (Math.abs(velocity) > 0.0001) {
          userOffset += velocity * dt;
          velocity *= Math.pow(0.05, dt / 1000);
        } else {
          velocity = 0;
        }
      }

      const cardPitch = isMobile ? 135 : 158;
      const totalPitch = cardPitch * 10;
      const halfPitch = totalPitch / 2;
      const scrollOffset = autoScrollOffset + userOffset;

      const centerX_px = containerWidth / 2;
      const normDivisor = isMobile ? 480 : 706;

      const baseYCenter = isMobile ? 145 : 158;

      for (let i = 0; i < 10; i++) {
        const cardEl = cardsRef.current[i];
        if (!cardEl) continue;

        let t = ((i * cardPitch - scrollOffset) % totalPitch + totalPitch) % totalPitch;
        if (t > halfPitch) t -= totalPitch;

        if (Math.abs(t) > halfPitch - 5) {
          cardEl.style.display = 'none';
          continue;
        }
        cardEl.style.display = 'block';

        const tNorm = t / normDivisor;
        const x = 720 + t * (1 + 0.07 * (tNorm * tNorm));
        const d = Math.abs(x - 720) / normDivisor;

        const baseW = isMobile ? 120 : 138;
        const addW = isMobile ? 65 : 55;
        const W = baseW + addW * (d * d);

        const xLeft = x - W / 2;
        const xRight = x + W / 2;
        const qLeft = Math.abs(xLeft - 720) / normDivisor;
        const qRight = Math.abs(xRight - 720) / normDivisor;

        const baseH = isMobile ? 170 : 200;
        const addH = isMobile ? 105 : 90;
        const expH = isMobile ? 2.2 : 2.4;

        const hLeft = baseH + addH * Math.pow(qLeft, expH);
        const hRight = baseH + addH * Math.pow(qRight, expH);

        const archAmount = isMobile ? 18 : 14;
        const yCenter = baseYCenter - archAmount * (d * d);

        const yLeftTop = yCenter - hLeft / 2;
        const yLeftBot = yCenter + hLeft / 2;
        const yRightTop = yCenter - hRight / 2;
        const yRightBot = yCenter + hRight / 2;

        const yMin = Math.min(yLeftTop, yRightTop);
        const yMax = Math.max(yLeftBot, yRightBot);
        const cardH = yMax - yMin;

        const cardLeftPx = centerX_px + (xLeft - 720) * u;
        const cardTopPx = yMin * u;
        const cardWPx = W * u;
        const cardHPx = cardH * u;

        cardEl.style.left = `${cardLeftPx.toFixed(1)}px`;
        cardEl.style.top = `${cardTopPx.toFixed(1)}px`;
        cardEl.style.width = `${cardWPx.toFixed(1)}px`;
        cardEl.style.height = `${cardHPx.toFixed(1)}px`;

        const cornerR = (isMobile ? 12 : 15) * u;

        const TL_x = 0;
        const TL_y = (yLeftTop - yMin) * u;
        const TR_x = cardWPx;
        const TR_y = (yRightTop - yMin) * u;
        const BR_x = cardWPx;
        const BR_y = (yRightBot - yMin) * u;
        const BL_x = 0;
        const BL_y = (yLeftBot - yMin) * u;

        const topDx = TR_x - TL_x;
        const topDy = TR_y - TL_y;
        const topLen = Math.hypot(topDx, topDy) || 1;
        const topUx = topDx / topLen;
        const topUy = topDy / topLen;

        const p0_top = { x: TL_x + topUx * cornerR, y: TL_y + topUy * cornerR };
        const p1_top = { x: TR_x - topUx * cornerR, y: TR_y - topUy * cornerR };

        const p1_right = { x: TR_x, y: TR_y + cornerR };
        const p2_right = { x: BR_x, y: BR_y - cornerR };

        const botDx = BL_x - BR_x;
        const botDy = BL_y - BR_y;
        const botLen = Math.hypot(botDx, botDy) || 1;
        const botUx = botDx / botLen;
        const botUy = botDy / botLen;

        const p2_bot = { x: BR_x + botUx * cornerR, y: BR_y + botUy * cornerR };
        const p3_bot = { x: BL_x - botUx * cornerR, y: BL_y - botUy * cornerR };

        const p3_left = { x: BL_x, y: BL_y - cornerR };
        const p0_left = { x: TL_x, y: TL_y + cornerR };

        const clipPathStr = `path('M ${p0_top.x.toFixed(2)} ${p0_top.y.toFixed(2)} ` +
          `L ${p1_top.x.toFixed(2)} ${p1_top.y.toFixed(2)} ` +
          `Q ${TR_x.toFixed(2)} ${TR_y.toFixed(2)} ${p1_right.x.toFixed(2)} ${p1_right.y.toFixed(2)} ` +
          `L ${p2_right.x.toFixed(2)} ${p2_right.y.toFixed(2)} ` +
          `Q ${BR_x.toFixed(2)} ${BR_y.toFixed(2)} ${p2_bot.x.toFixed(2)} ${p2_bot.y.toFixed(2)} ` +
          `L ${p3_bot.x.toFixed(2)} ${p3_bot.y.toFixed(2)} ` +
          `Q ${BL_x.toFixed(2)} ${BL_y.toFixed(2)} ${p3_left.x.toFixed(2)} ${p3_left.y.toFixed(2)} ` +
          `L ${p0_left.x.toFixed(2)} ${p0_left.y.toFixed(2)} ` +
          `Q ${TL_x.toFixed(2)} ${TL_y.toFixed(2)} ${p0_top.x.toFixed(2)} ${p0_top.y.toFixed(2)} Z')`;

        cardEl.style.clipPath = clipPathStr;
        (cardEl.style as any).webkitClipPath = clipPathStr;
      }

      reqId = requestAnimationFrame(render);
    };

    reqId = requestAnimationFrame(render);

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startPointerX = e.clientX;
      startPointerY = e.clientY;
      startPointerTime = performance.now();

      const target = (e.target as HTMLElement).closest('[data-card-index]');
      if (target) {
        const idxStr = target.getAttribute('data-card-index');
        targetCardIndex = idxStr !== null ? parseInt(idxStr, 10) : null;
      } else {
        targetCardIndex = null;
      }

      isDragging = true;
      dragStartX = e.clientX;
      dragStartUserOffset = userOffset;
      lastDragX = e.clientX;
      lastDragTime = performance.now();
      velocity = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dist = Math.hypot(e.clientX - startPointerX, e.clientY - startPointerY);

      if (dist > 6) {
        try {
          if (!container.hasPointerCapture(e.pointerId)) {
            container.setPointerCapture(e.pointerId);
          }
        } catch (err) {}
        container.classList.add('is-dragging');
      }

      const containerWidth = container.clientWidth || window.innerWidth;
      const u = getU(containerWidth);

      const currentX = e.clientX;
      const dx = (currentX - dragStartX) / u;
      userOffset = dragStartUserOffset - dx;

      const now = performance.now();
      const moveDt = now - lastDragTime;
      if (moveDt > 8) {
        const instantDx = (currentX - lastDragX) / u;
        velocity = -instantDx / moveDt;
        lastDragX = currentX;
        lastDragTime = now;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      container.classList.remove('is-dragging');
      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch (err) {}

      const dist = Math.hypot(e.clientX - startPointerX, e.clientY - startPointerY);
      const duration = performance.now() - startPointerTime;

      if (dist < 8 && duration < 400 && targetCardIndex !== null) {
        const selectedProd = carouselProducts[targetCardIndex];
        if (selectedProd) {
          velocity = 0;
          onSelectProduct(selectedProd);
        }
      }
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);

    return () => {
      cancelAnimationFrame(reqId);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
    };
  }, [carouselProducts, onSelectProduct]);

  return (
    <div className="relative w-full my-0 select-none overflow-hidden">
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y"
        role="region"
        aria-label="Koleksi Barang Bekas Kampus 3D Curved Carousel"
      >
        {carouselProducts.map((product, idx) => (
          <div
            key={product.id + '_' + idx}
            ref={(el) => {
              cardsRef.current[idx] = el;
            }}
            data-card-index={idx}
            onClick={() => onSelectProduct(product)}
            className="absolute top-0 left-0 bg-[#E8E2D5] overflow-hidden will-change-transform shadow-md hover:shadow-2xl hover:brightness-105 transition-all cursor-pointer group"
          >
            <img
              src={product.images[0]}
              alt={product.name}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none group-hover:scale-105 transition-transform duration-500 ease-out"
              loading="lazy"
              draggable={false}
            />
          </div>
        ))}
      </div>

      <div className="text-center mt-1 mb-4">
        <p className="text-[11px] sm:text-xs text-[#524B46] flex items-center justify-center gap-1.5 font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-[#B8860B] inline-block" />
          <span>Geser untuk menjelajah · Ketuk kartu untuk melihat detail</span>
        </p>
      </div>
    </div>
  );
};