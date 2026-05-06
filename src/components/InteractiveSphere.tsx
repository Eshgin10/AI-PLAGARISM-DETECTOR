import { useEffect, useRef, useState } from "react";

const InteractiveSphere = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      const target = containerRef.current;
      if (!target) return;

      const rect = target.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const dx = (event.clientX - cx) / window.innerWidth;
      const dy = (event.clientY - cy) / window.innerHeight;

      setTilt({ x: Math.max(-1, Math.min(1, dy)) * 18, y: Math.max(-1, Math.min(1, dx)) * 22 });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="sphere-stage"
      style={{
        perspective: "900px",
      }}
    >
      <div
        className="sphere-core"
        style={{
          transform: `rotateX(${-tilt.x}deg) rotateY(${tilt.y}deg) scale(${isHovered ? 1.06 : 1})`,
        }}
      >
        <div className="sphere-shine" />
        <div className="sphere-glare" />
        <div className="sphere-ring" />
      </div>
      <div className="sphere-shadow" />
    </div>
  );
};

export default InteractiveSphere;
