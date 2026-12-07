import React from "react";
import headerimage from  '../../assets/header-image.jpg'
import './Header.css';
const Header = () => {

 return(
     <div className="header">
        <img
          src={headerimage}
          alt=''
          width={1536}
          height={1024}
          loading='eager'
          fetchPriority='high'
          className="img"
        />



    </div>
 )
}
export default Header;
