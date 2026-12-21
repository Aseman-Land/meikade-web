import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Box, Typography, useTheme } from '@mui/material';

export interface HafezBookEdgeProps {
    totalPages?: number;
    paperColor?: string;
    coverColor?: string;
    description?: string;
    paperText?: string;
    onPageSelect?: (pageNumber: number) => void;
    onPageHover?: (pageNumber: number) => void;
}

export const HafezBookEdge: React.FC<HafezBookEdgeProps> = ({
    totalPages = 495,
    paperColor = '#f7f1e3',
    coverColor = '#5c1a1b',
    description = '',
    paperText = '',
    onPageSelect,
    onPageHover,
}) => {
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const theme = useTheme();

    const [size, setSize] = useState<{ width: number; height: number }>({
        width: 300,
        height: 440,
    });

    const [hoveredPage, setHoveredPage] = useState<number | null>(null);
    const [isInteracting, setIsInteracting] = useState(false);

    const animState = useRef({
        isDragging: false,
        pointerX: 150,
        pointerY: 220,
        targetBend: 0,
        currentBend: 0,
        selectedRatio: 0.5,
        lastNotifiedPage: -1,
    });

    const callbacksRef = useRef({ onPageSelect, onPageHover });
    callbacksRef.current = { onPageSelect, onPageHover };

    useEffect(() => {
        const el = wrapperRef.current;
        if (!el) return;

        const updateSize = () => {
            const rect = el.getBoundingClientRect();
            const nextW = Math.max(120, Math.round(rect.width));
            const nextH = Math.max(160, Math.round(rect.height));

            setSize((prev) =>
                prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
            );
        };

        updateSize();

        const observer = new ResizeObserver(() => {
            updateSize();
        });
        observer.observe(el);

        return () => observer.disconnect();
    }, []);

    const { width, height } = size;

    const coverThickness = Math.max(12, width * 0.055);
    const spineShadowWidth = 6;
    const pagesStartX = coverThickness + spineShadowWidth;
    const pagesEndX = width - coverThickness - spineShadowWidth;
    const pagesAreaWidth = Math.max(40, pagesEndX - pagesStartX);

    const adjustColor = (hex: string, amount: number): string => {
        const cleanHex = hex.replace('#', '');
        if (cleanHex.length !== 6) return hex;
        const num = parseInt(cleanHex, 16);
        const r = Math.min(255, Math.max(0, (num >> 16) + amount));
        const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amount));
        const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amount));
        return `rgb(${r}, ${g}, ${b})`;
    };

    const getPageFromX = useCallback(
        (x: number) => {
            const clampedX = Math.max(pagesStartX, Math.min(pagesEndX, x));
            const ratio = (clampedX - pagesStartX) / pagesAreaWidth;
            const page = Math.max(1, Math.min(totalPages, Math.round(ratio * (totalPages - 1)) + 1));
            return { page, ratio };
        },
        [pagesStartX, pagesEndX, pagesAreaWidth, totalPages]
    );

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        let animationFrameId: number;

        const render = () => {
            const state = animState.current;
            state.currentBend += (state.targetBend - state.currentBend) * 0.16;

            ctx.clearRect(0, 0, width, height);

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 8;
            ctx.fillStyle = coverColor;
            ctx.beginPath();
            ctx.roundRect(4, 10, width - 8, height - 20, 8);
            ctx.fill();
            ctx.restore();

            const drawCoverEdge = (x: number, isLeft: boolean) => {
                const grad = ctx.createLinearGradient(x, 0, x + coverThickness, 0);
                if (isLeft) {
                    grad.addColorStop(0, adjustColor(coverColor, 25));
                    grad.addColorStop(0.7, coverColor);
                    grad.addColorStop(1, adjustColor(coverColor, -35));
                } else {
                    grad.addColorStop(0, adjustColor(coverColor, -35));
                    grad.addColorStop(0.3, coverColor);
                    grad.addColorStop(1, adjustColor(coverColor, 25));
                }

                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.roundRect(
                    x,
                    10,
                    coverThickness,
                    height - 20,
                    isLeft ? [8, 2, 2, 8] : [2, 8, 8, 2]
                );
                ctx.fill();

                ctx.strokeStyle = 'rgba(218, 165, 32, 0.45)';
                ctx.lineWidth = 1.2;
                const lineX = isLeft ? x + coverThickness * 0.45 : x + coverThickness * 0.55;
                ctx.beginPath();
                ctx.moveTo(lineX, 24);
                ctx.lineTo(lineX, height - 24);
                ctx.stroke();
            };

            drawCoverEdge(4, true);
            drawCoverEdge(width - coverThickness - 4, false);

            const paperTop = 18;
            const paperBottom = height - 18;
            const paperHeight = Math.max(20, paperBottom - paperTop);

            const baseGrad = ctx.createLinearGradient(
                pagesStartX - spineShadowWidth,
                0,
                pagesEndX + spineShadowWidth,
                0
            );
            baseGrad.addColorStop(0, adjustColor(paperColor, -45));
            baseGrad.addColorStop(0.08, paperColor);
            baseGrad.addColorStop(0.5, adjustColor(paperColor, 8));
            baseGrad.addColorStop(0.92, paperColor);
            baseGrad.addColorStop(1, adjustColor(paperColor, -45));

            ctx.fillStyle = baseGrad;
            ctx.fillRect(
                pagesStartX - spineShadowWidth,
                paperTop,
                pagesAreaWidth + spineShadowWidth * 2,
                paperHeight
            );

            const visualLines = Math.min(totalPages, 160);
            const pointerRatio = state.selectedRatio;
            const pointerYNorm = Math.max(paperTop, Math.min(paperBottom, state.pointerY));

            const maxBendPx = Math.max(10, Math.min(26, pagesAreaWidth * 0.11));

            for (let i = 0; i <= visualLines; i++) {
                const lineRatio = i / visualLines;
                const baseX = pagesStartX + lineRatio * pagesAreaWidth;

                const dist = lineRatio - pointerRatio;
                const absDist = Math.abs(dist);

                const influence = Math.exp(-Math.pow(absDist * 6.5, 2));
                const bendOffset = state.currentBend * influence;

                const splitGap =
                    Math.abs(state.currentBend) > 0.5
                        ? Math.sign(dist) * Math.exp(-Math.pow(absDist * 18, 2)) * 4
                        : 0;

                const targetX = baseX + bendOffset + splitGap;

                const shade = Math.round(bendOffset * 1.1) - (i % 2 === 0 ? 12 : 22);
                ctx.strokeStyle = adjustColor(paperColor, shade);
                ctx.lineWidth = 1;

                ctx.beginPath();
                ctx.moveTo(baseX, paperTop);
                ctx.quadraticCurveTo(targetX, pointerYNorm, baseX, paperBottom);
                ctx.stroke();
            }

            state.targetBend = Math.max(-maxBendPx, Math.min(maxBendPx, state.targetBend));

            if (state.isDragging || Math.abs(state.currentBend) > 1) {
                const activeX = pagesStartX + pointerRatio * pagesAreaWidth + state.currentBend * 0.85;
                const alpha = Math.min(1, Math.abs(state.currentBend) / 15 + (state.isDragging ? 0.6 : 0));

                ctx.save();
                const glowGrad = ctx.createLinearGradient(0, paperTop, 0, paperBottom);
                glowGrad.addColorStop(0, 'rgba(128, 128, 128, 0)');
                glowGrad.addColorStop(0.5, `rgba(128, 128, 128, ${alpha * 0.9})`);
                glowGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');

                ctx.strokeStyle = glowGrad;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(pagesStartX + pointerRatio * pagesAreaWidth, paperTop);
                ctx.quadraticCurveTo(activeX, pointerYNorm, pagesStartX + pointerRatio * pagesAreaWidth, paperBottom);
                ctx.stroke();

                if (state.isDragging) {
                    const radial = ctx.createRadialGradient(activeX, pointerYNorm, 2, activeX, pointerYNorm, 28);
                    radial.addColorStop(0, 'rgba(128, 128, 128, 0.55)');
                    radial.addColorStop(1, 'rgba(128, 128, 128, 0)');
                    ctx.fillStyle = radial;
                    ctx.beginPath();
                    ctx.arc(activeX, pointerYNorm, 28, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            const topShadow = ctx.createLinearGradient(0, paperTop, 0, paperTop + 14);
            topShadow.addColorStop(0, 'rgba(0,0,0,0.18)');
            topShadow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = topShadow;
            ctx.fillRect(pagesStartX - spineShadowWidth, paperTop, pagesAreaWidth + spineShadowWidth * 2, 14);

            const bottomShadow = ctx.createLinearGradient(0, paperBottom - 14, 0, paperBottom);
            bottomShadow.addColorStop(0, 'rgba(0,0,0,0)');
            bottomShadow.addColorStop(1, 'rgba(0,0,0,0.22)');
            ctx.fillStyle = bottomShadow;
            ctx.fillRect(pagesStartX - spineShadowWidth, paperBottom - 14, pagesAreaWidth + spineShadowWidth * 2, 14);

            animationFrameId = requestAnimationFrame(render);
        };

        animationFrameId = requestAnimationFrame(render);
        return () => cancelAnimationFrame(animationFrameId);
    }, [
        width,
        height,
        totalPages,
        paperColor,
        coverColor,
        coverThickness,
        pagesStartX,
        pagesEndX,
        pagesAreaWidth,
    ]);

    const updateInteraction = (clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        const { page, ratio } = getPageFromX(x);
        const state = animState.current;

        const deltaX = x - state.pointerX;
        state.pointerX = x;
        state.pointerY = y;
        state.selectedRatio = ratio;

        const maxBendPx = Math.max(10, Math.min(26, pagesAreaWidth * 0.11));
        state.targetBend = Math.max(-maxBendPx, Math.min(maxBendPx, state.targetBend + deltaX * 0.85));

        if (state.lastNotifiedPage !== page) {
            state.lastNotifiedPage = page;
            setHoveredPage(page);
            callbacksRef.current.onPageHover?.(page);
        }
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        animState.current.isDragging = true;
        animState.current.pointerX = x;
        animState.current.pointerY = y;
        setIsInteracting(true);
        updateInteraction(e.clientX, e.clientY);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!animState.current.isDragging) return;
        updateInteraction(e.clientX, e.clientY);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!animState.current.isDragging) return;
        e.currentTarget.releasePointerCapture(e.pointerId);

        const state = animState.current;
        state.isDragging = false;
        state.targetBend = 0;
        setIsInteracting(false);

        const finalPage = state.lastNotifiedPage > 0 ? state.lastNotifiedPage : 1;
        callbacksRef.current.onPageSelect?.(finalPage);
    };

    return (
        <Box
            sx={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                userSelect: 'none',
                touchAction: 'none',
            }}
        >
            <Box
                sx={{
                    minHeight: 32,
                    mb: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isInteracting ? 1 : 0.75,
                    transition: 'opacity 0.2s ease',
                }}
            >
                <Typography
                    variant="body2"
                    sx={{
                        px: 2,
                        py: 0.5,
                        borderRadius: 4,
                        bgcolor: isInteracting ? theme.palette.primary.main : 'action.hover',
                        color: isInteracting ? theme.palette.primary.contrastText : 'text.secondary',
                        fontWeight: 600,
                        transition: 'all 0.2s ease',
                    }}
                >
                    {isInteracting && hoveredPage
                        ? paperText.replaceAll('%1', hoveredPage.toString())
                        : description}
                </Typography>
            </Box>

            <Box
                ref={wrapperRef}
                sx={{
                    width: 'min(70vw, 300px)',
                    height: 'min(70vh, 1200px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    style={{
                        width: `${width}px`,
                        height: `${height}px`,
                        cursor: isInteracting ? 'grabbing' : 'grab',
                        display: 'block',
                    }}
                />
            </Box>
        </Box>
    );
};